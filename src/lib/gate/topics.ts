export type GateTopic = {
  slug: string;
  label: string;
  title: string;
  paragraphs: string[];
};

export const GATE_TOPICS: GateTopic[] = [
  {
    slug: "about",
    label: "About",
    title: "About",
    paragraphs: [
      "Bastion is a civilian preparedness exercise. You rehearse an outbreak response: how a situation spreads, how hospital load changes, and what a policy lever does to the picture.",
      "The models are for training. They are not medical guidance, and they are not a forecast of a real event.",
    ],
  },
  {
    slug: "app",
    label: "Get the app",
    title: "Get the app",
    paragraphs: [
      "There is no separate store app. Bastion runs in the browser.",
      "Open this site on a phone, or scan the code on the sign-in screen. It opens the same site.",
    ],
  },
  {
    slug: "scenarios",
    label: "Scenarios",
    title: "Scenarios",
    paragraphs: [
      "The command dashboard is the list of exercises. It opens after you create an account and sign in.",
      "From there you can open a scenario and the console. Neither is available before an account exists.",
    ],
  },
  {
    slug: "help",
    label: "Help",
    title: "Help",
    paragraphs: [
      "Create an account with a work email, or sign in with a passkey you have already added on this site.",
      "Continue with Google or Apple on the sign-in screen. If this server has not been given those provider keys yet, the screen says so and you can use a work email or a passkey.",
      "Touch a place on the globe to see nearby cities. Lift your finger, or move the pointer away, and those cities disappear. The dotted globe stays as it was.",
    ],
  },
  {
    slug: "terms",
    label: "Terms",
    title: "Terms of Service",
    paragraphs: [
      "Bastion is a training exercise. Do not rely on it for a real emergency, a diagnosis, or a public-health order.",
      "An account is required before the command dashboard, the console, or a scenario. You are responsible for the email address you register.",
      "You may close the account from the account page. Deletion waits 14 days, and you can cancel it by signing in again during that time.",
    ],
  },
  {
    slug: "privacy",
    label: "Privacy",
    title: "Privacy Policy",
    paragraphs: [
      "Bastion stores the name and email you submit, a hash of the password, and the sessions you open. A device cookie remembers this browser.",
      "Verification and reset messages are queued by the server. Until outbound mail is connected, they stay on the server rather than going to the public internet.",
      "The exercise map does not follow real people. A session may store a coarse place from the network address, and that place may be empty.",
    ],
  },
  {
    slug: "cookies",
    label: "Cookies",
    title: "Cookie Use",
    paragraphs: [
      "This site uses three cookies, all for the service itself. They are not advertising cookies.",
      "The session cookie signs you in. The CSRF cookie checks that a signed-in action came from this site. The device cookie is a random id for this browser.",
    ],
  },
  {
    slug: "careers",
    label: "Careers",
    title: "Careers",
    paragraphs: ["No roles are listed."],
  },
  {
    slug: "press",
    label: "Press",
    title: "Press",
    paragraphs: ["No press contact is published for this exercise."],
  },
  {
    slug: "imprint",
    label: "Imprint",
    title: "Imprint",
    paragraphs: [
      "Bastion is a civilian preparedness exercise published as a website. No postal address or company registration is given here.",
      "Educational models, not medical guidance.",
    ],
  },
];

export function gateTopic(slug: string): GateTopic | undefined {
  return GATE_TOPICS.find((topic) => topic.slug === slug);
}
