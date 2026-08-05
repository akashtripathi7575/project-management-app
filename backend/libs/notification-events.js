import { createNotification, createNotifications } from "./notification-service.js";

const displayStatus = (status) => status.replaceAll("-", " ");

const commentPreview = (body, maximumLength = 80) => {
  const normalized = body.replace(/\s+/g, " ").trim();
  if (normalized.length <= maximumLength) return normalized;
  return `${normalized.slice(0, maximumLength - 1).trimEnd()}…`;
};

const notifyTaskAssigned = ({ task, actor, recipients, eventKey }) =>
  createNotifications({
    recipients,
    excludeUsers: [actor],
    actor,
    workspace: task.workspace,
    type: "task-assigned",
    title: "Task assigned",
    message: `You were assigned to “${task.title}”.`,
    link: `/dashboard/tasks/${task._id}`,
    relatedEntity: { task: task._id, project: task.project },
    deduplicationKey: `task-assigned:${task._id}:${eventKey}`,
  });

const notifyTaskStatusChanged = ({ task, actor, previousStatus }) =>
  createNotifications({
    recipients: [...task.assignees, task.createdBy],
    excludeUsers: [actor],
    actor,
    workspace: task.workspace,
    type: "task-status-changed",
    title: "Task status changed",
    message: `“${task.title}” moved from ${displayStatus(previousStatus)} to ${displayStatus(task.status)}.`,
    link: `/dashboard/tasks/${task._id}`,
    relatedEntity: { task: task._id, project: task.project },
    deduplicationKey: `task-status:${task._id}:v${task.__v}`,
  });

const notifyTaskCommentAdded = ({ task, comment, actor }) =>
  createNotifications({
    recipients: [...task.assignees, task.createdBy],
    excludeUsers: [actor],
    actor,
    workspace: task.workspace,
    type: "comment-added",
    title: "New task comment",
    message: `New comment on “${task.title}”: “${commentPreview(comment.body)}”`,
    link: `/dashboard/tasks/${task._id}`,
    relatedEntity: {
      task: task._id,
      project: task.project,
      comment: comment._id,
    },
  });

const notifyWorkspaceInvitation = ({ invitation, recipient, actor, workspace, rawToken }) =>
  createNotification({
    recipient,
    actor,
    workspace: workspace._id,
    type: "workspace-invitation",
    title: "Workspace invitation",
    message: `You were invited to join “${workspace.name}” as ${invitation.role}.`,
    link: `/invitations/${rawToken}`,
    relatedEntity: { invitation: invitation._id },
    deduplicationKey: `workspace-invitation:${invitation._id}`,
  });

const notifyInvitationAccepted = ({ invitation, workspace, actor }) =>
  createNotifications({
    recipients: [workspace.owner, invitation.invitedBy],
    excludeUsers: [actor],
    actor,
    workspace: workspace._id,
    type: "invitation-accepted",
    title: "Invitation accepted",
    message: `${actor.name} joined “${workspace.name}”.`,
    link: "/dashboard/members",
    relatedEntity: { invitation: invitation._id, user: actor._id },
    deduplicationKey: `invitation-accepted:${invitation._id}`,
  });

const notifyMemberRoleChanged = ({ recipient, actor, workspace, previousRole, nextRole }) =>
  createNotification({
    recipient,
    actor,
    workspace: workspace._id,
    type: "member-role-changed",
    title: "Workspace role changed",
    message: `Your role in “${workspace.name}” changed from ${previousRole} to ${nextRole}.`,
    link: `/dashboard/workspaces/${workspace._id}`,
    relatedEntity: { user: recipient },
  });

const notifyMemberRemoved = ({ recipient, actor, workspace }) =>
  createNotification({
    recipient,
    actor,
    workspace: workspace._id,
    type: "member-removed",
    title: "Removed from workspace",
    message: `You were removed from “${workspace.name}”.`,
    relatedEntity: { user: recipient },
  });

export {
  commentPreview,
  notifyInvitationAccepted,
  notifyMemberRemoved,
  notifyMemberRoleChanged,
  notifyTaskAssigned,
  notifyTaskCommentAdded,
  notifyTaskStatusChanged,
  notifyWorkspaceInvitation,
};
