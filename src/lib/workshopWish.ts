// This stable wire tag keeps wishes distinct in the existing private feedback
// inbox without changing the server schema or exposing a read endpoint.
export const WISH_ENDPOINT = "https://ff14-raid-hub-feedback-cyrus.tenaciousode8.chatgpt.site/api/feedback";
export const WISH_TITLE = "[Workshop Wish]";
export const NAME_LIMIT = 40;
export const WISH_LIMIT = 1000;

export function workshopWishPayload(characterInput: string, wishInput: string, website: string) {
  const character = characterInput.trim().normalize("NFC");
  const wish = wishInput.replace(/\r\n?/g, "\n").trim().normalize("NFC");
  if (!character || character.length > NAME_LIMIT || /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(character)) return null;
  if (!wish || wish.length > WISH_LIMIT || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(wish)) return null;
  return {
    kind: "website",
    raid: "", phase: "", view: "", seed: "",
    title: WISH_TITLE,
    body: JSON.stringify({ character, wish }),
    website,
  };
}
