// Turns a phone number into a WhatsApp chat link.
// Example: "0801 234 5678" -> "https://wa.me/2348012345678"
export function whatsappLink(phone: string, message = "") {
  // Keep the digits only (removes spaces, +, dashes)
  let digits = phone.replace(/\D/g, "");

  // Nigerian numbers often start with 0. WhatsApp wants the country code (234) instead.
  if (digits.startsWith("0")) {
    digits = "234" + digits.slice(1);
  }

  const text = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${text}`;
}
