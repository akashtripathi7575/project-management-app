import Notification from "../models/notification.js";

const idString = (value) => (value?._id ?? value)?.toString();

const logNotificationFailure = (error, input) => {
  console.error("Notification creation failed.", {
    type: input?.type,
    recipient: idString(input?.recipient),
    code: error?.code,
    name: error?.name,
  });
};

const createNotification = async (input) => {
  try {
    return await Notification.create(input);
  } catch (error) {
    if (error?.code === 11000) return null;
    logNotificationFailure(error, input);
    return null;
  }
};

const createNotifications = async ({ recipients, excludeUsers = [], ...input }) => {
  const excluded = new Set(excludeUsers.map(idString).filter(Boolean));
  const uniqueRecipients = [
    ...new Map(
      recipients
        .map((recipient) => [idString(recipient), recipient])
        .filter(([recipientId]) => recipientId && !excluded.has(recipientId)),
    ).values(),
  ];

  const notifications = await Promise.all(
    uniqueRecipients.map((recipient) => createNotification({ ...input, recipient })),
  );

  return notifications.filter(Boolean);
};

export { createNotification, createNotifications };
