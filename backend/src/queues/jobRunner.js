import {
  notifyExpiringSoon,
  notifyExpired,
  sendPasswordResetEmail,
  sendRegistrationReceivedEmail,
  sendPlanActivatedEmail,
  sendVerificationOTPEmail,
  sendGuestPassEmail,
  sendDailySummaryEmailToAdmin,
  sendBirthdayEmail,
  sendPlainEmail,
} from "../services/notificationService.js";
import {
  sendPushToMember,
  sendPushToAdminsAndStaff,
  sendPushToAdmins,
  sendPushToAllMembers,
} from "../services/pushNotificationService.js";

export async function executeNotificationJob(name, data) {
  if (name === "send-email") {
    switch (data.type) {
      case "expiring_soon":
        await notifyExpiringSoon(data.member, data.daysLeft);
        break;
      case "expired":
        await notifyExpired(data.member);
        break;
      case "password_reset":
        await sendPasswordResetEmail(data.member, data.resetLink);
        break;
      case "registration_received":
        await sendRegistrationReceivedEmail(data.member);
        break;
      case "activation":
        await sendPlanActivatedEmail(data.member, data.planDetails);
        break;
      case "otp":
        await sendVerificationOTPEmail(data.member, data.otp);
        break;
      case "guest_pass":
        await sendGuestPassEmail(data.email, data.guestName, data.passDetails);
        break;
      case "daily_summary":
        await sendDailySummaryEmailToAdmin(data.email, data.date, data.totalPlates, data.breakdown);
        break;
      case "birthday_wish":
        await sendBirthdayEmail(data.member);
        break;
      case "plain":
        await sendPlainEmail({ to: data.to, subject: data.subject, text: data.text });
        break;
      default:
        console.error(`[QUEUE] Unknown email type: ${data.type}`);
    }
  } else if (name === "send-push") {
    switch (data.type) {
      case "member":
        await sendPushToMember(data.memberId, data.payload);
        break;
      case "admins_staff":
        await sendPushToAdminsAndStaff(data.payload);
        break;
      case "admins":
        await sendPushToAdmins(data.payload);
        break;
      case "all_members":
        await sendPushToAllMembers(data.payload);
        break;
      default:
        console.error(`[QUEUE] Unknown push type: ${data.type}`);
    }
  }
}

export function runInlineWithRetry(name, data, attempts = 3, baseDelayMs = 5000) {
  setImmediate(async () => {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        await executeNotificationJob(name, data);
        return;
      } catch (err) {
        const isLast = attempt === attempts;
        console.error(
          `[INLINE-QUEUE] ${name} (${data.type}) attempt ${attempt}/${attempts} failed:`,
          err.message
        );
        if (isLast) return;
        await new Promise((resolve) => setTimeout(resolve, baseDelayMs * 2 ** (attempt - 1)));
      }
    }
  });
}
