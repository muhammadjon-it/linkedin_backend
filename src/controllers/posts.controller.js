// Imports
import { randomUUID } from "node:crypto";
import { readData, saveData } from "../utils/db.js";
import { notifyAfterSave } from "../utils/createNotification.js";
import { normalizeImageUrl } from "../utils/imageUrl.js";

// Helper: safe author info (no passwordHash)
function getAuthor(users, authorId) {
  const user = users.find((u) => u.id === authorId);

  if (!user) {
    return null;
  }

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    headline: user.headline,
    avatarUrl: user.avatarUrl,
  };
}

// Helper: build post object for frontend
function formatPost(post, users, comments, myId) {
  return {
    ...post,
    author: getAuthor(users, post.authorId),
    likesCount: post.likes.length,
    likedByMe: post.likes.includes(myId),
    commentsCount: comments.filter((c) => c.postId === post.id).length,
  };
}

// Helper: validation, returns error message or empty string
function validatePost(text, imageUrl) {
  if (typeof text !== "string" || text.trim() === "") {
    return "Post text is required";
  }

  if (text.trim().length > 3000) {
    return "Post text is too long (max 3000)";
  }

  if (imageUrl === null) {
    return "Use a valid HTTP or HTTPS image URL";
  }

  return "";
}

// Get all posts (newest first)
export async function getPosts(req, res, next) {
  try {
    const posts = await readData("posts");
    const users = await readData("users");
    const comments = await readData("comments");

    const sorted = [...posts].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    const result = sorted.map((post) =>
      formatPost(post, users, comments, req.userId)
    );

    res.json(result);
  } catch (error) {
    next(error);
  }
}

// Create post
export async function createPost(req, res, next) {
  try {
    const { text, imageUrl } = req.body || {};

    // Validation
    const url = imageUrl === undefined ? undefined : normalizeImageUrl(imageUrl);
    const message = validatePost(text, url);
    if (message) {
      return res.status(400).json({ message });
    }

    const users = await readData("users");
    if (!users.some((user) => user.id === req.userId)) {
      return res.status(401).json({ message: "Invalid token" });
    }

    const now = new Date().toISOString();
    const newPost = {
      id: randomUUID(),
      authorId: req.userId,
      text: text.trim(),
      imageUrl: url || "",
      likes: [],
      createdAt: now,
      updatedAt: now,
    };

    // Save
    await saveData("posts", (posts) => {
      posts.push(newPost);
    });

    res.status(201).json(formatPost(newPost, users, [], req.userId));
  } catch (error) {
    next(error);
  }
}

// Update own post
export async function updatePost(req, res, next) {
  try {
    const { text, imageUrl } = req.body || {};

    // Validation
    const url = imageUrl === undefined ? undefined : normalizeImageUrl(imageUrl);
    const message = validatePost(text, url);
    if (message) {
      return res.status(400).json({ message });
    }

    // Check post and owner
    const allPosts = await readData("posts");
    const found = allPosts.find((p) => p.id === req.params.id);

    if (!found) {
      return res.status(404).json({ message: "Post not found" });
    }

    if (found.authorId !== req.userId) {
      return res.status(403).json({ message: "You can edit only your own post" });
    }

    const [users, comments] = await Promise.all([readData("users"), readData("comments")]);

    // Update
    let updated = null;

    await saveData("posts", (posts) => {
      const post = posts.find((p) => p.id === req.params.id);

      if (!post) {
        return false;
      }

      post.text = text.trim();
      if (url !== undefined) {
        post.imageUrl = url;
      }
      post.updatedAt = new Date().toISOString();
      updated = post;
    });

    if (!updated) {
      return res.status(404).json({ message: "Post not found" });
    }

    res.json(formatPost(updated, users, comments, req.userId));
  } catch (error) {
    next(error);
  }
}

// Delete own post (and its comments)
export async function deletePost(req, res, next) {
  try {
    const postId = req.params.id;

    // Check post and owner
    const allPosts = await readData("posts");
    const found = allPosts.find((p) => p.id === postId);

    if (!found) {
      return res.status(404).json({ message: "Post not found" });
    }

    if (found.authorId !== req.userId) {
      return res.status(403).json({ message: "You can delete only your own post" });
    }

    // Delete post
    const removed = await saveData("posts", (posts) => {
      const index = posts.findIndex((p) => p.id === postId);
      if (index === -1) {
        return false;
      }
      posts.splice(index, 1);
      return true;
    });

    if (!removed) return res.status(404).json({ message: "Post not found" });

    // Comments
    try {
      await saveData("comments", (comments) => {
        const rest = comments.filter((c) => c.postId !== postId);
        if (rest.length === comments.length) return false;
        comments.length = 0;
        comments.push(...rest);
      });
    } catch (error) {
      console.error("Comment cleanup failed:", error.code || error.name);
      return res.json({ message: "Post deleted", warning: "Post deleted, but its comments could not be removed" });
    }

    return res.json({ message: "Post deleted" });
  } catch (error) {
    next(error);
  }
}

// Like or unlike (toggle)
export async function toggleLike(req, res, next) {
  try {
    const result = await saveData("posts", (posts) => {
      const post = posts.find((p) => p.id === req.params.id);

      if (!post) {
        return false;
      }

      const liked = !post.likes.includes(req.userId);

      if (liked) {
        post.likes.push(req.userId);
      } else {
        post.likes = post.likes.filter((id) => id !== req.userId);
      }

      return { liked, likesCount: post.likes.length, authorId: post.authorId };
    });

    if (result === false) {
      return res.status(404).json({ message: "Post not found" });
    }

    // Notification (not for own post)
    const notification = result.liked && result.authorId !== req.userId
      ? await notifyAfterSave({
        userId: result.authorId,
        type: "like",
        fromUserId: req.userId,
        postId: req.params.id,
        eventKey: "like:" + req.params.id + ":" + req.userId,
      }, "Like saved, but notification could not be created")
      : {};

    res.json({ liked: result.liked, likesCount: result.likesCount, ...notification });
  } catch (error) {
    next(error);
  }
}

// Get comments of a post (oldest first)
export async function getComments(req, res, next) {
  try {
    const posts = await readData("posts");
    const users = await readData("users");
    const comments = await readData("comments");

    const post = posts.find((p) => p.id === req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const result = comments
      .filter((c) => c.postId === post.id)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map((c) => ({ ...c, author: getAuthor(users, c.authorId) }));

    res.json(result);
  } catch (error) {
    next(error);
  }
}

// Add comment
export async function addComment(req, res, next) {
  try {
    const { text } = req.body || {};

    // Validation
    if (typeof text !== "string" || text.trim() === "") {
      return res.status(400).json({ message: "Comment text is required" });
    }

    if (text.trim().length > 1000) {
      return res.status(400).json({ message: "Comment is too long (max 1000)" });
    }

    const users = await readData("users");
    const author = getAuthor(users, req.userId);
    if (!author) return res.status(401).json({ message: "Invalid token" });

    const newComment = {
      id: randomUUID(),
      postId: req.params.id,
      authorId: req.userId,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };

    let postAuthorId;
    // Lock
    await saveData("posts", async (posts) => {
      const post = posts.find((item) => item.id === newComment.postId);
      if (!post) return false;
      await saveData("comments", (comments) => {
        comments.push(newComment);
      });
      postAuthorId = post.authorId;
      return false;
    });

    if (!postAuthorId) return res.status(404).json({ message: "Post not found" });

    const notification = postAuthorId !== req.userId
      ? await notifyAfterSave({
        userId: postAuthorId,
        type: "comment",
        fromUserId: req.userId,
        postId: newComment.postId,
        eventKey: "comment:" + newComment.id,
      }, "Comment saved, but notification could not be created")
      : {};

    res.status(201).json({ ...newComment, author, ...notification });
  } catch (error) {
    next(error);
  }
}
