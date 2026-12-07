const SENDER_NAME = process.env.BREVO_SENDER_NAME || "Mom's Kitchen";
const SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL || "admin@yourdomain.com";

async function sendEmail({ to, subject, html }) {
  if (!process.env.BREVO_API_KEY) {
    console.warn("[NOTIFY] BREVO_API_KEY not found. Skipping email sending.");
    return;
  }

  const payload = {
    sender: { name: SENDER_NAME, email: SENDER_EMAIL },
    to: [{ email: to }],
    subject: subject,
    htmlContent: html
  };

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "accept": "application/json",
        "api-key": process.env.BREVO_API_KEY,
        "content-type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to send email via Brevo");
    }

    console.log(`[NOTIFY] Email sent to ${to} (MessageId: ${data.messageId})`);
    return data;
  } catch (error) {
    console.error(`[NOTIFY-ERROR] Brevo API Error:`, error.message);
    throw error;
  }
}

export async function notifyExpiringSoon(member, daysLeft) {
  console.log(`[NOTIFY] Preparing to email ${member.memberId} (${member.email}) - expires in ${daysLeft} days`);

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e0e7ff; border-radius: 12px; background-color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
      <h2 style="color: #4f46e5; margin-top: 0;">Action Required: Subscription Expiring</h2>
      <p>Hello <strong>${member.name}</strong>,</p>
      <p>This is a friendly reminder that your meal plan subscription at Mom's Kitchen is expiring in <strong>${daysLeft} days</strong>.</p>
      <p>To avoid any interruption to your daily meals, please visit the mess office to renew your subscription, or you can conveniently raise a renewal request directly from your online dashboard.</p>
      
      <div style="text-align: center; margin: 30px 0;">
        <a href="${process.env.FRONTEND_URL || "http://localhost:5173"}/member" style="background-color: #4f46e5; color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Renew Online</a>
      </div>
      
      <hr style="border: 0; border-top: 1px solid #f3f4f6; margin: 25px 0;" />
      <p style="font-size: 14px; color: #374151;">Thank you,</p>
      <p style="font-size: 14px; color: #374151;"><strong>Mom's Kitchen Administration</strong></p>
    </div>
  `;

  try {
    await sendEmail({
      to: member.email,
      subject: `Your meal plan expires in ${daysLeft} days!`,
      html,
    });
    console.log(`[NOTIFY] Email sent to ${member.email}`);
  } catch (err) {
    console.error(`[NOTIFY-ERROR] Failed to send email to ${member.email}:`, err.message);
  }
}

export async function notifyExpired(member) {
  console.log(`[NOTIFY] Preparing to email ${member.memberId} (${member.email}) - plan EXPIRED`);

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #fee2e2; border-radius: 8px; background-color: #fffafb;">
      <h2 style="color: #ef4444;">Subscription Expired</h2>
      <p>Hello <strong>${member.name}</strong>,</p>
      <p>Your meal plan subscription at Mom's Kitchen has officially <strong>expired</strong>.</p>
      <p>Your dynamic QR code is now inactive and you will not be able to scan for meals.</p>
      <p>Please visit the mess office at your earliest convenience to renew your plan.</p>
      <br />
      <p>Thank you,</p>
      <p><strong>Mom's Kitchen Administration</strong></p>
    </div>
  `;

  try {
    await sendEmail({
      to: member.email,
      subject: `Action Required: Your meal plan has expired`,
      html,
    });
    console.log(`[NOTIFY] Expiration email sent to ${member.email}`);
  } catch (err) {
    console.error(`[NOTIFY-ERROR] Failed to send email to ${member.email}:`, err.message);
  }
}

export async function sendPasswordResetEmail(member, resetLink) {
  console.log(`[NOTIFY] Preparing password reset email for ${member.memberId} (${member.email})`);

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e0e7ff; border-radius: 12px; background-color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
      <div style="text-align: center; margin-bottom: 20px;">
        <h2 style="color: #4f46e5; margin: 0; font-size: 24px;">Reset Your Password</h2>
        <p style="color: #6b7280; font-size: 14px; margin-top: 5px;">Mom's Kitchen Central Portal</p>
      </div>
      <p>Hello <strong>${member.name}</strong>,</p>
      <p>We received a request to reset your password for your Mom's Kitchen account (ID: <strong>${member.memberId}</strong>).</p>
      <p>Click the button below to choose a new password. This link is valid for <strong>15 minutes</strong> and can only be used once.</p>
      
      <div style="text-align: center; margin: 30px 0;">
        <a href="${resetLink}" style="background-color: #4f46e5; color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Reset Password</a>
      </div>
      
      <p style="font-size: 12px; color: #9ca3af;">If the button doesn't work, you can copy and paste the following link directly into your browser:</p>
      <p style="font-size: 12px; color: #4f46e5; word-break: break-all;">${resetLink}</p>
      
      <hr style="border: 0; border-top: 1px solid #f3f4f6; margin: 25px 0;" />
      <p style="font-size: 12px; color: #6b7280; text-align: center; margin: 0;">If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.</p>
    </div>
  `;

  try {
    await sendEmail({
      to: member.email,
      subject: "Reset your Mom's Kitchen password",
      html,
    });
    console.log(`[NOTIFY] Password reset email sent to ${member.email}`);
  } catch (err) {
    console.error(`[NOTIFY-ERROR] Failed to send password reset email to ${member.email}:`, err.message);
    throw err;
  }
}

export async function sendRegistrationReceivedEmail(member) {
  console.log(`[NOTIFY] Preparing registration received email for ${member.memberId} (${member.email})`);

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e0e7ff; border-radius: 12px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid #f3f4f6; padding-bottom: 15px;">
        <h2 style="color: #6366f1; margin: 0; font-size: 24px;">Registration Received! 🥣</h2>
        <p style="color: #6b7280; font-size: 14px; margin-top: 5px;">Mom's Kitchen Portal</p>
      </div>
      
      <p>Hello <strong>${member.name}</strong>,</p>
      <p>Thank you for registering at Mom's Kitchen! We are excited to serve you fresh, quality meals.</p>
      
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 15px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0 0 8px 0; font-size: 14px; color: #475569;"><strong>Your Account Credentials:</strong></p>
        <p style="margin: 0 0 5px 0; font-size: 14px;">Member ID: <strong style="color: #6366f1; font-size: 16px;">${member.memberId}</strong></p>
        <p style="margin: 0; font-size: 12px; color: #64748b;">(Use this Member ID along with your chosen password to log into your dashboard)</p>
      </div>

      <div style="border-left: 4px solid #f59e0b; background-color: #fffbeb; padding: 15px; border-radius: 4px; margin: 20px 0;">
        <p style="margin: 0; font-size: 14px; color: #b45309; font-weight: bold;">⚠️ Subscription Pending Activation</p>
        <p style="margin: 5px 0 0 0; font-size: 13px; color: #d97706; line-height: 1.4;">
          Your account is currently inactive. Please visit the mess office to verify your identity, make your plan payment, and activate your daily QR code.
        </p>
      </div>

      <p style="font-size: 14px; line-height: 1.5; color: #334155;">
        Once activated, you can log in to access your secure, dynamic QR code to scan for your registered meals.
      </p>
      
      <hr style="border: 0; border-top: 1px solid #f3f4f6; margin: 25px 0;" />
      <p style="font-size: 12px; color: #6b7280; text-align: center; margin: 0;">
        Need help? Contact the Mom's kitchen office.
      </p>
    </div>
  `;

  try {
    await sendEmail({
      to: member.email,
      subject: "Welcome to Mom's Kitchen - Registration Pending Activation",
      html,
    });
    console.log(`[NOTIFY] Registration email sent to ${member.email}`);
  } catch (err) {
    console.error(`[NOTIFY-ERROR] Failed to send registration email to ${member.email}:`, err.message);
  }
}

const formatDateOnly = (d) => {
  if (!d) return "";
  if (typeof d === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
    const datePart = d.split("T")[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return datePart;
  }
  const dateObj = d instanceof Date ? d : new Date(d);
  if (isNaN(dateObj.getTime())) return String(d);
  
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export async function sendPlanActivatedEmail(member, planDetails) {
  console.log(`[NOTIFY] Preparing plan activation email for ${member.memberId} (${member.email})`);

  const mealChips = (planDetails.meals || [])
    .map(m => `<span style="background-color: #e0e7ff; color: #4338ca; padding: 3px 10px; border-radius: 12px; font-size: 12px; font-weight: bold; margin-right: 5px; display: inline-block;">${m}</span>`)
    .join("");

  const dueMessage = planDetails.dueAmount > 0 
    ? `<p style="margin: 0; font-size: 13px; color: #ef4444; font-weight: bold;">Pending Balance Due: ₹${planDetails.dueAmount}</p>` 
    : `<p style="margin: 0; font-size: 13px; color: #10b981; font-weight: bold;">Plan fully paid! No dues remaining.</p>`;

  const formattedStart = formatDateOnly(planDetails.startDate);
  const formattedEnd = formatDateOnly(planDetails.endDate);

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #d1fae5; border-radius: 12px; background-color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
      <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid #ecfdf5; padding-bottom: 15px;">
        <h2 style="color: #10b981; margin: 0; font-size: 24px;">Your Plan is Active! 🎉</h2>
        <p style="color: #6b7280; font-size: 14px; margin-top: 5px;">Mom's Kitchen Meal Portal</p>
      </div>
      
      <p>Hello <strong>${member.name}</strong>,</p>
      <p>We are pleased to inform you that your meal plan subscription has been <strong>approved and activated</strong>!</p>
      
      <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <h4 style="margin: 0 0 12px 0; color: #166534; font-size: 16px; border-bottom: 1px solid #dcfce7; padding-bottom: 5px;">Plan Details:</h4>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 6px 0; color: #475569; width: 35%;"><strong>Selected Plan:</strong></td>
            <td style="padding: 6px 0; color: #1e293b;">${planDetails.label || "Custom Plan"}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #475569;"><strong>Meals Included:</strong></td>
            <td style="padding: 6px 0; color: #1e293b;">${mealChips || "None"}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #475569;"><strong>Valid From:</strong></td>
            <td style="padding: 6px 0; color: #1e293b;">${formattedStart}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #475569;"><strong>Valid Until:</strong></td>
            <td style="padding: 6px 0; color: #1e293b;">${formattedEnd}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #475569;"><strong>Total Price:</strong></td>
            <td style="padding: 6px 0; color: #1e293b;">₹${planDetails.price}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #475569;"><strong>Amount Paid:</strong></td>
            <td style="padding: 6px 0; color: #1e293b; font-weight: bold; color: #10b981;">₹${planDetails.amountPaid}</td>
          </tr>
        </table>
        <div style="margin-top: 12px; padding-top: 8px; border-top: 1px dashed #bbf7d0;">
          ${dueMessage}
        </div>
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${process.env.FRONTEND_URL || "http://localhost:5173"}/login" style="background-color: #10b981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Access Member Portal</a>
      </div>

      <p style="font-size: 14px; line-height: 1.5; color: #334155;">
        You can now log in using your Member ID (<strong>${member.memberId}</strong>) to view your <strong>dynamic, rotating QR code</strong>. Show this QR code to the scanner at the kitchen during your registered meal hours to get served!
      </p>
      
      <hr style="border: 0; border-top: 1px solid #f3f4f6; margin: 25px 0;" />
      <p style="font-size: 12px; color: #6b7280; text-align: center; margin: 0;">
        Enjoy your meals! If you have any questions, feel free to visit the mess office.
      </p>
    </div>
  `;

  try {
    await sendEmail({
      to: member.email,
      subject: "Subscription Activated! Welcome to Mom's Kitchen 🎉",
      html,
    });
    console.log(`[NOTIFY] Plan activation email sent to ${member.email}`);
  } catch (err) {
    console.error(`[NOTIFY-ERROR] Failed to send plan activation email to ${member.email}:`, err.message);
  }
}

export async function sendVerificationOTPEmail(member, otp) {
  console.log(`[NOTIFY] Preparing verification OTP email for ${member.memberId} (${member.email})`);

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
      <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid #f1f5f9; padding-bottom: 15px;">
        <h2 style="color: #0f766e; margin: 0; font-size: 24px;">Verify Your Email Address ✉️</h2>
        <p style="color: #6b7280; font-size: 14px; margin-top: 5px;">Mom's Kitchen Portal Verification</p>
      </div>
      <p>Hello <strong>${member.name}</strong>,</p>
      <p>Your account (ID: <strong>${member.memberId}</strong>) has been approved by the mess administrator.</p>
      <p>Please use the following 6-digit verification code to activate your account and start using your meal plan:</p>
      
      <div style="text-align: center; margin: 30px 0;">
        <div style="background-color: #f1f5f9; color: #0f766e; font-size: 32px; font-weight: bold; letter-spacing: 6px; padding: 15px 30px; border-radius: 8px; display: inline-block; border: 1px dashed #0f766e;">
          ${otp}
        </div>
      </div>
      
      <p style="font-size: 13px; color: #6b7280; text-align: center;">This code is valid for <strong>5 minutes</strong>. If you did not register for Mom's Kitchen, you can safely ignore this email.</p>
      
      <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 25px 0;" />
      <p style="font-size: 12px; color: #6b7280; text-align: center; margin: 0;">Mom's Kitchen Administration</p>
    </div>
  `;

  try {
    await sendEmail({
      to: member.email,
      subject: `Your Mom's Kitchen Verification Code: ${otp}`,
      html,
    });
    console.log(`[NOTIFY] Verification OTP email sent to ${member.email}`);
  } catch (err) {
    console.error(`[NOTIFY-ERROR] Failed to send verification OTP email to ${member.email}:`, err.message);
  }
}

export async function sendGuestPassEmail(email, guestName, passDetails) {
  console.log(`[NOTIFY] Preparing guest pass email for ${guestName} (${email})`);

  const passUrl = `${process.env.FRONTEND_URL || "http://localhost:5173"}/guest-pass/${passDetails.qrToken}`;

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #d1fae5; border-radius: 12px; background-color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
      <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid #ecfdf5; padding-bottom: 15px;">
        <h2 style="color: #10b981; margin: 0; font-size: 24px;">Your Guest Meal Pass is Active! 🥣</h2>
        <p style="color: #6b7280; font-size: 14px; margin-top: 5px;">Mom's Kitchen Guest Portal</p>
      </div>
      
      <p>Hello <strong>${guestName}</strong>,</p>
      <p>A guest meal ticket has been issued for you at Mom's Kitchen!</p>
      
      <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <h4 style="margin: 0 0 12px 0; color: #166534; font-size: 16px; border-bottom: 1px solid #dcfce7; padding-bottom: 5px;">Pass Details:</h4>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 6px 0; color: #475569; width: 35%;"><strong>Visitor Name:</strong></td>
            <td style="padding: 6px 0; color: #1e293b;">${guestName}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #475569;"><strong>Valid Date:</strong></td>
            <td style="padding: 6px 0; color: #1e293b;">${passDetails.date}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #475569;"><strong>Meal Session:</strong></td>
            <td style="padding: 6px 0; color: #1e293b; font-weight: bold; color: #10b981;">${passDetails.meal}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #475569;"><strong>Amount Paid:</strong></td>
            <td style="padding: 6px 0; color: #1e293b;">₹${passDetails.price}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #475569;"><strong>Issued By:</strong></td>
            <td style="padding: 6px 0; color: #1e293b; font-style: italic;">Mess Office (Walk-in)</td>
          </tr>
        </table>
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${passUrl}" style="background-color: #10b981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">View QR Pass</a>
      </div>

      <p style="font-size: 14px; line-height: 1.5; color: #334155;">
        Please click the button above to view your active QR code. Show this QR code to the scanner at the kitchen during your meal session to get served!
      </p>
      
      <hr style="border: 0; border-top: 1px solid #f3f4f6; margin: 25px 0;" />
      <p style="font-size: 12px; color: #6b7280; text-align: center; margin: 0;">
        Mom's Kitchen Administration
      </p>
    </div>
  `;

  try {
    await sendEmail({
      to: email,
      subject: `Your Mom's Kitchen Guest Pass for ${passDetails.meal} (${passDetails.date})`,
      html,
    });
    console.log(`[NOTIFY] Guest pass email sent to ${email}`);
  } catch (err) {
    console.error(`[NOTIFY-ERROR] Failed to send guest pass email to ${email}:`, err.message);
  }
}

export async function sendDailySummaryEmailToAdmin(email, date, totalPlates, breakdown) {
  console.log(`[NOTIFY] Preparing daily summary email for ${email}`);

  const b = breakdown || { Breakfast: {}, Lunch: {}, Dinner: {} };
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e0e7ff; border-radius: 12px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid #f3f4f6; padding-bottom: 15px;">
        <h2 style="color: #4f46e5; margin: 0; font-size: 24px;">Daily Operations Summary 📊</h2>
        <p style="color: #6b7280; font-size: 14px; margin-top: 5px;">${date}</p>
      </div>
      
      <p>Hello Admin,</p>
      <p>Here is the daily summary of meals served at Mom's Kitchen for <strong>${date}</strong>.</p>
      
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 15px; border-radius: 8px; margin: 20px 0; text-align: center;">
        <p style="margin: 0; font-size: 14px; color: #475569;"><strong>Total Plates Served</strong></p>
        <p style="margin: 5px 0 0 0; font-size: 28px; font-weight: bold; color: #4f46e5;">${totalPlates}</p>
      </div>

      <h4 style="margin: 0 0 12px 0; color: #1e293b; font-size: 16px;">Breakdown by Meal:</h4>
      
      <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 20px;">
        <thead>
          <tr style="background-color: #f1f5f9; text-align: left;">
            <th style="padding: 10px; border-bottom: 1px solid #cbd5e1;">Meal</th>
            <th style="padding: 10px; border-bottom: 1px solid #cbd5e1;">Total</th>
            <th style="padding: 10px; border-bottom: 1px solid #cbd5e1;">Veg</th>
            <th style="padding: 10px; border-bottom: 1px solid #cbd5e1;">Non-Veg</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Breakfast</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${b.Breakfast?.total || 0}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${b.Breakfast?.Veg || 0}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${b.Breakfast?.["Non-Veg"] || 0}</td>
          </tr>
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Lunch</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${b.Lunch?.total || 0}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${b.Lunch?.Veg || 0}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${b.Lunch?.["Non-Veg"] || 0}</td>
          </tr>
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Dinner</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${b.Dinner?.total || 0}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${b.Dinner?.Veg || 0}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${b.Dinner?.["Non-Veg"] || 0}</td>
          </tr>
        </tbody>
      </table>
      
      <p style="font-size: 14px; line-height: 1.5; color: #334155;">
        You can view detailed metrics and historical trends on your Admin Dashboard.
      </p>
      
      <hr style="border: 0; border-top: 1px solid #f3f4f6; margin: 25px 0;" />
      <p style="font-size: 12px; color: #6b7280; text-align: center; margin: 0;">
        Mom's Kitchen System Automation
      </p>
    </div>
  `;

  try {
    await sendEmail({
      to: email,
      subject: `Mom's Kitchen - Daily Summary for ${date} 📊`,
      html,
    });
    console.log(`[NOTIFY] Daily summary email sent to ${email}`);
  } catch (err) {
    console.error(`[NOTIFY-ERROR] Failed to send daily summary email to ${email}:`, err.message);
  }
}

export async function sendBirthdayEmail(member) {
  console.log(`[NOTIFY] Preparing birthday email for ${member.memberId} (${member.email})`);

  const html = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
      
      <!-- Attractive Top Banner -->
      <div style="background-color: #f59e0b; padding: 40px 20px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 28px;">🎉 Happy Birthday, ${member.name.split(' ')[0]}! 🎂</h1>
      </div>
      
      <!-- Clean, Simple Body -->
      <div style="padding: 30px; background-color: #ffffff; color: #374151; font-size: 16px; line-height: 1.6; text-align: center;">
        <p style="font-size: 18px; font-weight: 500; color: #111827; margin-top: 0;">We hope you have a fantastic day! 🎈</p>
        
        <!-- Subtle Highlight Box -->
        <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 15px; margin: 25px auto; border-radius: 0 8px 8px 0; max-width: 80%; text-align: left;">
          <p style="margin: 0; color: #b45309; font-weight: 500;">
            <em>Enjoy your special day with great food and good times. 🍽️</em>
          </p>
        </div>
        
        <!-- Signature -->
        <p style="margin-bottom: 0; margin-top: 30px;">
          Best wishes from,<br/>
          <strong style="color: #ea580c; font-size: 18px;">Mom's Kitchen 🎁</strong>
        </p>
      </div>
      
    </div>
  `;

  try {
    await sendEmail({
      to: member.email,
      subject: `A special birthday note for ${member.name.split(' ')[0]} from Mom's Kitchen 🎈`,
      html,
    });
    console.log(`[NOTIFY] Birthday email sent to ${member.email}`);
  } catch (err) {
    console.error(`[NOTIFY-ERROR] Failed to send birthday email to ${member.email}:`, err.message);
  }
}

export async function sendPlainEmail({ to, subject, text }) {
  if (!to || !subject || !text) {
    console.warn("[NOTIFY] Missing fields for plain email. Skipping.");
    return;
  }

  const escapedHtml = String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br/>");

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e5e7eb; border-radius: 12px; background-color: #ffffff;">
      <p style="font-size: 15px; color: #374151; line-height: 1.6; margin: 0;">${escapedHtml}</p>
    </div>
  `;

  try {
    await sendEmail({ to, subject, html });
    console.log(`[NOTIFY] Plain email sent to ${to}`);
  } catch (err) {
    console.error(`[NOTIFY-ERROR] Failed to send plain email to ${to}:`, err.message);
  }
}

