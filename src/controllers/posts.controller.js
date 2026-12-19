// Imports
import { randomUUID } from "node:crypto";
import { readData, saveData } from "../utils/db.js";
import { notifyAfterSave } from "../utils/createNotification.js";
import { normalizeImageUrl } from "../utils/imageUrl.js";
import { publishPostMedia, removePostMedia } from "../utils/postMedia.js";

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
  const { saves = [], reposts = [], media = [], ...original } = post;
  return {
    ...original,
    media,
    author: getAuthor(users, post.authorId),
    likesCount: post.likes.length,
    likedByMe: post.likes.includes(myId),
    commentsCount: comments.filter((c) => c.postId === post.id).length,
    reposts: reposts.map((repost) => ({ ...repost, user: getAuthor(users, repost.userId) })),
    repostCount: reposts.length,
    repostedByMe: reposts.some((repost) => repost.userId === myId),
    savedByMe: saves.some((save) => save.userId === myId),
  };
}

// Helper: validation, returns error message or empty string
function validatePost(text, imageUrl, hasMedia) {
  if (typeof text !== "string") {
    return "Post text must be a string";
  }

  if (text.trim().length > 3000) {
    return "Post text is too long (max 3000)";
  }

  if (imageUrl === null) {
    return "Use a valid HTTP or HTTPS image URL";
  }

  if (text.trim() === "" && !imageUrl && !hasMedia) {
    return "Write something or add a photo or video";
  }

  return "";
}

// Cleanup
function mediaUrlPath(value) {
  if (!value) return "";
  try {
    const url = new URL(value, "http://localhost");
    return decodeURIComponent(url.pathname).toLowerCase();
  } catch {
    return "";
  }
}

async function cleanMedia(media) {
  if (!media.length) return;

  try {
    await saveData("posts", async (posts) => {
      const inUse = new Set();
      for (const post of posts) {
        for (const item of post.media ?? []) inUse.add(item.url.toLowerCase());
        inUse.add(mediaUrlPath(post.imageUrl));
      }

      const users = await readData("users");
      for (const user of users) {
        inUse.add(mediaUrlPath(user.avatarUrl));
        inUse.add(mediaUrlPath(user.coverUrl));
      }

      await removePostMedia(media.filter((item) => !inUse.has(item.url.toLowerCase())));
      return false;
    });
  } catch (error) {
    console.error("Post media cleanup failed:", error.code || error.name);
  }
}

async function discardMedia(media) {
  if (!media.length) return;
  try {
    await removePostMedia(media);
  } catch (error) {
    console.error("Post media rollback failed:", error.code || error.name);
  }
}

// Upload access
export async function checkUploadAccess(req, res, next) {
  if (!req.is("multipart/form-data")) return next();

  try {
    const users = await readData("users");
    if (!users.some((user) => user.id === req.userId)) {
      return res.status(401).json({ message: "Invalid token" });
    }

    if (req.params.id) {
      const posts = await readData("posts");
      const post = posts.find((item) => item.id === req.params.id);
      if (!post) return res.status(404).json({ message: "Post not found" });
      if (post.authorId !== req.userId) {
        return res.status(403).json({ message: "You can edit only your own post" });
      }
    }

    next();
  } catch (error) {
    next(error);
  }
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

    res.set("Cache-Control", "private, no-store").json(result);
  } catch (error) {
    next(error);
  }
}

// Create post
export async function createPost(req, res, next) {
  let media = [];
  let committed = false;

  try {
    const { text = "", imageUrl } = req.body || {};
    const staged = req.postMedia;

    // Validation
    const url = imageUrl === undefined ? undefined : normalizeImageUrl(imageUrl);
    const message = validatePost(text, url, Boolean(staged?.length));
    if (message) {
      return res.status(400).json({ message });
    }

    const users = await readData("users");
    if (!users.some((user) => user.id === req.userId)) {
      return res.status(401).json({ message: "Invalid token" });
    }

    if (staged) media = await publishPostMedia(staged);
    if (res.destroyed) return;

    const now = new Date().toISOString();
    const newPost = {
      id: randomUUID(),
      authorId: req.userId,
      text: text.trim(),
      imageUrl: media.length ? "" : url || "",
      media,
      likes: [],
      createdAt: now,
      updatedAt: now,
    };

    // Save
    committed = await saveData("posts", (posts) => {
      if (res.destroyed) return false;
      posts.push(newPost);
      return true;
    });
    if (committed && !res.destroyed) res.status(201).json(formatPost(newPost, users, [], req.userId));
  } catch (error) {
    next(error);
  } finally {
    if (!committed) await discardMedia(media);
    await req.finishPostMedia?.();
  }
}

// Update own post
export async function updatePost(req, res, next) {
  let media = [];
  let committed = false;
  try {
    const { text = "", imageUrl, keepMediaIds } = req.body || {};
    const staged = req.postMedia;

    // Validation
    const url = imageUrl === undefined ? undefined : normalizeImageUrl(imageUrl);
    const message = validatePost(text, url, true);
    if (message) {
      return res.status(400).json({ message });
    }

    if (keepMediaIds !== undefined && (
      !Array.isArray(keepMediaIds) || keepMediaIds.length > 10 ||
      keepMediaIds.some((id) => typeof id !== "string") ||
      new Set(keepMediaIds).size !== keepMediaIds.length ||
      url !== undefined || staged
    )) {
      return res.status(400).json({ message: "Invalid retained media list" });
    }

    // Ownership
    const allPosts = await readData("posts");
    const found = allPosts.find((p) => p.id === req.params.id);

    if (!found) {
      return res.status(404).json({ message: "Post not found" });
    }

    if (found.authorId !== req.userId) {
      return res.status(403).json({ message: "You can edit only your own post" });
    }

    const [users, comments] = await Promise.all([readData("users"), readData("comments")]);
    if (staged) media = await publishPostMedia(staged);

    // Update
    let removedMedia = [];
    let failure = null;

    const updated = await saveData("posts", (posts) => {
      if (res.destroyed) return false;
      const post = posts.find((p) => p.id === req.params.id);

      if (!post) {
        failure = { status: 404, message: "Post not found" };
        return false;
      }

      if (post.authorId !== req.userId) {
        failure = { status: 403, message: "You can edit only your own post" };
        return false;
      }

      const previous = post.media ?? [];
      let nextMedia = previous;
      let nextUrl = post.imageUrl || "";
      if (staged || url !== undefined) {
        nextMedia = media;
        nextUrl = url || "";
      } else if (keepMediaIds !== undefined) {
        nextMedia = previous.filter((item) => keepMediaIds.includes(item.id));
        if (nextMedia.length !== keepMediaIds.length) {
          failure = { status: 400, message: "One or more retained files are no longer on this post" };
          return false;
        }
        nextUrl = "";
      }

      const contentError = validatePost(text, nextUrl, nextMedia.length > 0);
      if (contentError) {
        failure = { status: 400, message: contentError };
        return false;
      }

      post.text = text.trim();
      post.imageUrl = nextUrl;
      post.media = nextMedia;
      post.updatedAt = new Date().toISOString();
      removedMedia = previous.filter((item) => !nextMedia.some((next) => next.id === item.id));
      return post;
    });

    if (!updated) {
      if (failure && !res.destroyed) return res.status(failure.status).json({ message: failure.message });
      return;
    }

    committed = true;
    await cleanMedia(removedMedia);
    if (!res.destroyed) res.json(formatPost(updated, users, comments, req.userId));
  } catch (error) {
    next(error);
  } finally {
    if (!committed) await discardMedia(media);
    await req.finishPostMedia?.();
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
      if (posts[index].authorId !== req.userId) return false;
      const [post] = posts.splice(index, 1);
      return post;
    });

    if (!removed) return res.status(404).json({ message: "Post not found" });

    await cleanMedia(removed.media ?? []);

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

// Saved posts
export async function getSavedPosts(req, res, next) {
  try {
    const [posts, users, comments] = await Promise.all([
      readData("posts"), readData("users"), readData("comments"),
    ]);
    if (!getAuthor(users, req.userId)) {
      return res.status(401).json({ message: "Invalid token" });
    }

    const saved = posts
      .map((post) => ({ post, save: post.saves?.find((item) => item.userId === req.userId) }))
      .filter(({ save }) => save)
      .sort((a, b) => new Date(b.save.savedAt) - new Date(a.save.savedAt))
      .map(({ post }) => formatPost(post, users, comments, req.userId));

    res.set("Cache-Control", "private, no-store").json(saved);
  } catch (error) {
    next(error);
  }
}

async function changeSavedPost(req, res, next, shouldSave) {
  try {
    const [users, comments] = await Promise.all([readData("users"), readData("comments")]);
    if (!getAuthor(users, req.userId)) {
      return res.status(401).json({ message: "Invalid token" });
    }

    let post;
    await saveData("posts", (posts) => {
      post = posts.find((item) => item.id === req.params.id);
      if (!post) return false;

      const saves = post.saves ?? [];
      const saved = saves.some((item) => item.userId === req.userId);
      if (saved === shouldSave) return false;

      post.saves = shouldSave
        ? [...saves, { userId: req.userId, savedAt: new Date().toISOString() }]
        : saves.filter((item) => item.userId !== req.userId);
    });

    if (!post) return res.status(404).json({ message: "Post not found" });
    res.set("Cache-Control", "private, no-store").json(formatPost(post, users, comments, req.userId));
  } catch (error) {
    next(error);
  }
}

export function savePost(req, res, next) {
  return changeSavedPost(req, res, next, true);
}

export function unsavePost(req, res, next) {
  return changeSavedPost(req, res, next, false);
}

// Repost
export async function repostPost(req, res, next) {
  try {
    const { text = "" } = req.body || {};
    if (typeof text !== "string" || text.trim().length > 3000) {
      return res.status(400).json({ message: "Repost text must be a string up to 3000 characters" });
    }

    const [users, comments] = await Promise.all([readData("users"), readData("comments")]);
    if (!getAuthor(users, req.userId)) {
      return res.status(401).json({ message: "Invalid token" });
    }

    let post;
    const added = await saveData("posts", (posts) => {
      post = posts.find((item) => item.id === req.params.id);
      if (!post) return false;

      const reposts = post.reposts ?? [];
      if (reposts.some((item) => item.userId === req.userId)) return false;
      post.reposts = [...reposts, {
        id: randomUUID(),
        userId: req.userId,
        text: text.trim(),
        createdAt: new Date().toISOString(),
      }];
      return true;
    });

    if (!post) return res.status(404).json({ message: "Post not found" });
    const notification = added && post.authorId !== req.userId
      ? await notifyAfterSave({
        userId: post.authorId,
        type: "repost",
        fromUserId: req.userId,
        postId: post.id,
        eventKey: "repost:" + post.id + ":" + req.userId,
      }, "Repost saved, but notification could not be created")
      : {};

    res.status(added ? 201 : 200).set("Cache-Control", "private, no-store")
      .json({ ...formatPost(post, users, comments, req.userId), ...notification });
  } catch (error) {
    next(error);
  }
}

export async function undoRepost(req, res, next) {
  try {
    const [users, comments] = await Promise.all([readData("users"), readData("comments")]);
    if (!getAuthor(users, req.userId)) {
      return res.status(401).json({ message: "Invalid token" });
    }

    let post;
    await saveData("posts", (posts) => {
      post = posts.find((item) => item.id === req.params.id);
      if (!post) return false;

      const reposts = post.reposts ?? [];
      const remaining = reposts.filter((item) => item.userId !== req.userId);
      if (remaining.length === reposts.length) return false;
      post.reposts = remaining;
    });

    if (!post) return res.status(404).json({ message: "Post not found" });
    res.set("Cache-Control", "private, no-store").json(formatPost(post, users, comments, req.userId));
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
