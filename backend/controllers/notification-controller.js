import Notification from "../models/notification.js";

const recipientFilter = (req) => ({ recipient: req.user._id, isDeleted: { $ne: true } });

const listNotifications = async (req, res) => {
  try {
    const { unreadOnly, type } = req.query;
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const filter = recipientFilter(req);
    if (unreadOnly === "true") filter.isRead = false;
    if (type) filter.type = type;

    const skip = (page - 1) * limit;
    const [notifications, total] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit),
      Notification.countDocuments(filter),
    ]);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    res.status(200).json({
      notifications,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1 && totalPages > 0,
      },
    });
  } catch (error) {
    console.error("List notifications error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const getUnreadNotificationCount = async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      ...recipientFilter(req),
      isRead: false,
    });
    res.status(200).json({ unreadCount: count });
  } catch (error) {
    console.error("Unread notification count error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const markNotificationRead = async (req, res) => {
  try {
    const notification = await Notification.findOne({
      _id: req.params.notificationId,
      ...recipientFilter(req),
    });
    if (!notification) {
      return res.status(404).json({ message: "Notification not found." });
    }

    if (!notification.isRead) {
      notification.isRead = true;
      notification.readAt = new Date();
      await notification.save();
    }

    res.status(200).json({
      message: "Notification marked as read.",
      notification,
    });
  } catch (error) {
    console.error("Mark notification read error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const markAllNotificationsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { ...recipientFilter(req), isRead: false },
      { $set: { isRead: true, readAt: new Date() } },
    );
    res.status(200).json({
      message: "Notifications marked as read.",
      updatedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("Mark all notifications read error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const deleteNotification = async (req, res) => {
  try {
    const filter = { _id: req.params.notificationId, ...recipientFilter(req) };
    const existing = await Notification.findOne(filter);
    if (existing?.type === "task-due-soon") {
      await Notification.updateMany(filter, { $set: { isDeleted: true, isRead: true, title: "Deleted reminder", message: "Deleted reminder", link: null, actor: null } });
      return res.json({ message: "Notification deleted successfully." });
    }
    const notification = await Notification.findOneAndDelete({
      _id: req.params.notificationId,
      ...recipientFilter(req),
    });
    if (!notification) {
      return res.status(404).json({ message: "Notification not found." });
    }
    res.status(200).json({ message: "Notification deleted successfully." });
  } catch (error) {
    console.error("Delete notification error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

export {
  deleteNotification,
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
};
