// Imports
import { randomUUID } from "node:crypto";
import { readData, saveData } from "../utils/db.js";
import { createNotification } from "../utils/createNotification.js";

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

  if (imageUrl) {
    if (typeof imageUrl !== "string" || !/^https?:\/\//i.test(imageUrl)) {
      return "Image URL must start with http:// or https://";
    }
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
    const message = validatePost(text, imageUrl);
    if (message) {
      return res.status(400).json({ message });
    }

    const now = new Date().toISOString();
    const newPost = {
      id: randomUUID(),
      authorId: req.userId,
      text: text.trim(),
      imageUrl: imageUrl || "",
      likes: [],
      createdAt: now,
      updatedAt: now,
    };

    // Save
    await saveData("posts", (posts) => {
      posts.push(newPost);
    });

    const users = await readData("users");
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
    const message = validatePost(text, imageUrl);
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

    // Update
    let updated = null;

    await saveData("posts", (posts) => {
      const post = posts.find((p) => p.id === req.params.id);

      if (!post) {
        return false;
      }

      post.text = text.trim();
      if (imageUrl !== undefined) {
        post.imageUrl = imageUrl;
      }
      post.updatedAt = new Date().toISOString();
      updated = post;
    });

    if (!updated) {
      return res.status(404).json({ message: "Post not found" });
    }

    const users = await readData("users");
    const comments = await readData("comments");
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
    await saveData("posts", (posts) => {
      const index = posts.findIndex((p) => p.id === postId);
      if (index === -1) {
        return false;
      }
      posts.splice(index, 1);
    });

    // Delete its comments
    await saveData("comments", (comments) => {
      const rest = comments.filter((c) => c.postId !== postId);
      comments.length = 0;
      comments.push(...rest);
    });

    res.json({ message: "Post deleted" });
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
    if (result.liked && result.authorId !== req.userId) {
      await createNotification({
        userId: result.authorId,
        type: "like",
        fromUserId: req.userId,
        postId: req.params.id,
      });
    }

    res.json({ liked: result.liked, likesCount: result.likesCount });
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

    const posts = await readData("posts");
    const post = posts.find((p) => p.id === req.params.id);

    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const newComment = {
      id: randomUUID(),
      postId: post.id,
      authorId: req.userId,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };

    // Save
    await saveData("comments", (comments) => {
      comments.push(newComment);
    });

    // Notification (not for own post)
    if (post.authorId !== req.userId) {
      await createNotification({
        userId: post.authorId,
        type: "comment",
        fromUserId: req.userId,
        postId: post.id,
      });
    }

    const users = await readData("users");
    res.status(201).json({
      ...newComment,
      author: getAuthor(users, req.userId),
    });
  } catch (error) {
    next(error);
  }
}