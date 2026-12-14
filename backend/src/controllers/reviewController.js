const reviewService = require("../services/reviewService");
const reviewModel = require("../models/reviewModel");
const userModel = require("../models/user.model");

const MODERATOR_ROLES = ["admin", "staff"];

const fail = (res, error) =>
  res
    .status(error.statusCode || 500)
    .json({ success: false, message: error.message });

const getProductReviews = async (req, res) => {
  try {
    const { productId } = req.params;
    const reviews = await reviewService.fetchReviewsByProductId(productId);
    return res.status(200).json({ success: true, data: reviews });
  } catch (error) {
    return fail(res, error);
  }
};

const createReview = async (req, res) => {
  try {
    const { productId } = req.params;

    const profile = await userModel.getUserById(req.user.id);

    if (!profile) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const review = await reviewService.addReview(productId, {
      user_id: req.user.id,
      user_name: profile.name,
      user_image_url: req.body.user_image_url ?? null,
      review_rating: req.body.review_rating,
      review_comment: req.body.review_comment,
      images: Array.isArray(req.body.images) ? req.body.images : [],
    });

    return res.status(201).json({ success: true, data: review });
  } catch (error) {
    return fail(res, error);
  }
};

const updateReview = async (req, res) => {
  try {
    const { productId, reviewId } = req.params;

    const review = await reviewModel.getReviewOwner(productId, reviewId);
    if (!review) {
      return res
        .status(404)
        .json({ success: false, message: "Review not found" });
    }

    const role = await userModel.getUserRole(req.user.id);
    const isModerator = MODERATOR_ROLES.includes(role);

    // Guests and other customers can never edit a review they do not own.
    if (!isModerator && review.user_id !== req.user.id) {
      return res
        .status(403)
        .json({ success: false, message: "You can only edit your own review" });
    }

    const updatedReview = await reviewService.editReview(
      productId,
      reviewId,
      req.body,
    );
    return res.status(200).json({ success: true, data: updatedReview });
  } catch (error) {
    return fail(res, error);
  }
};

const deleteReview = async (req, res) => {
  try {
    const { productId, reviewId } = req.params;

    const review = await reviewModel.getReviewOwner(productId, reviewId);
    if (!review) {
      return res
        .status(404)
        .json({ success: false, message: "Review not found" });
    }

    const role = await userModel.getUserRole(req.user.id);
    const isModerator = MODERATOR_ROLES.includes(role);

    if (!isModerator && review.user_id !== req.user.id) {
      return res
        .status(403)
        .json({ success: false, message: "You can only delete your own review" });
    }

    await reviewService.removeReview(productId, reviewId);
    return res
      .status(200)
      .json({ success: true, message: "Review deleted successfully" });
  } catch (error) {
    return fail(res, error);
  }
};

const createReply = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const profile = await userModel.getUserById(req.user.id);

    // The reply author is always the authenticated shop account, never a
    // client-supplied name.
    const reply = await reviewService.addReply(reviewId, {
      replier_name: profile?.name || "Play House",
      reply_image_url: null,
      reply_comment: req.body.reply_comment,
    });
    return res.status(201).json({ success: true, data: reply });
  } catch (error) {
    return fail(res, error);
  }
};

const updateReply = async (req, res) => {
  try {
    const { replyId } = req.params;
    const updatedReply = await reviewService.editReply(replyId, {
      reply_comment: req.body.reply_comment,
      reply_image_url: req.body.reply_image_url ?? null,
    });
    return res.status(200).json({ success: true, data: updatedReply });
  } catch (error) {
    return fail(res, error);
  }
};

const deleteReply = async (req, res) => {
  try {
    const { replyId } = req.params;
    await reviewService.removeReply(replyId);
    return res
      .status(200)
      .json({ success: true, message: "Reply deleted successfully" });
  } catch (error) {
    return fail(res, error);
  }
};

const getTopRatedReviews = async (req, res) => {
  try {
    const reviews = await reviewService.fetchTopRatedReviews();
    return res.status(200).json({ success: true, data: reviews });
  } catch (error) {
    return fail(res, error);
  }
};

module.exports = {
  getProductReviews,
  createReview,
  updateReview,
  deleteReview,
  createReply,
  updateReply,
  deleteReply,
  getTopRatedReviews,
};
