/**
 * AdVantage: template presets.
 *
 * The three starting points (product launch, seasonal offer, event invitation) and the builder that
 * turns one into a linked landing page, newsletter, and banner.
 */

/** Editorial starting points. Each preset creates a linked, editable draft campaign. */
export const TEMPLATE_PRESETS = [
  {
    key: "launch",
    label: "Product launch",
    brand: "FORME",
    name: "The everyday collection",
    description:
      "Warm, sculptural, and quietly confident. A considered start for your next product.",
    headline: "A new kind of everyday.",
    subtitle:
      "Thoughtful objects. Beautifully simple living. Meet a collection designed to make the ordinary feel extraordinary.",
    cta: "Meet the collection",
    offer: "Made for the way you live.",
    eyebrow: "INTRODUCING THE NEW COLLECTION",
    bg: "#f1e9dc",
    text: "#203e30",
    accent: "#245942",
    promo: "#d8e2ca",
    subject: "Something beautiful is taking shape",
    promoTitle: "A little more intention",
    body: "Discover considered shapes, honest materials, and pieces that feel at home from day one. This is your invitation to slow down and find something you will love for longer.",
    services: [
      ["Considered design", "Simple shapes with a lasting point of view."],
      ["Everyday quality", "Details that make a difference, every day."],
      ["A personal touch", "Make the collection your own."],
    ],
  },
  {
    key: "sale",
    label: "Seasonal offer",
    brand: "OFF/SEASON",
    name: "The good things edit",
    description:
      "Bold type, electric blue, and a bright point of view. Built for an offer worth noticing.",
    headline: "Good things. Less ordinary.",
    subtitle:
      "Your favorites, with a fresh perspective. Explore the seasonal edit and make room for something good.",
    cta: "Explore the edit",
    offer: "A fresh edit. A limited moment.",
    eyebrow: "THE SEASONAL EDIT IS HERE",
    bg: "#2339d5",
    text: "#ffffff",
    accent: "#dcf58b",
    promo: "#eef4d0",
    subject: "Your next favorite is in the edit",
    promoTitle: "Make it a good season",
    body: "A handpicked collection for a fresh start. Discover the pieces you keep coming back to, explore something unexpected, and find your own way to make this season feel new.",
    services: [
      ["Handpicked favorites", "A focused collection, chosen with care."],
      ["A fresh perspective", "Rediscover the pieces that make you feel good."],
      ["Your kind of style", "A little inspiration. Plenty of possibilities."],
    ],
  },
  {
    key: "event",
    label: "Event invitation",
    brand: "AFTER HOURS",
    name: "An evening of bright ideas",
    description:
      "An atmospheric invitation with luminous greens and an unmistakable sense of occasion.",
    headline: "Meet beyond the ordinary.",
    subtitle:
      "A gathering for curious minds, good conversations, and the ideas that happen when we come together.",
    cta: "Discover the evening",
    offer: "Great minds. Good company.",
    eyebrow: "YOU ARE INVITED",
    bg: "#102f25",
    text: "#e7f0d4",
    accent: "#d8ef99",
    promo: "#d8e5bf",
    subject: "An invitation to something different",
    promoTitle: "An evening worth making time for",
    body: "Step away from the everyday and into a room full of possibility. Explore the program, meet the people behind the ideas, and find a conversation that stays with you.",
    services: [
      ["Fresh perspectives", "Ideas from people who see things differently."],
      ["Meaningful connections", "Meet the minds behind the conversation."],
      ["A shared experience", "Come curious. Leave inspired."],
    ],
  },
];

// --- Template helpers ---
/** A copy of a template preset. Throws for an unknown key. */
export function getTemplate(key) {
  const preset = TEMPLATE_PRESETS.find((item) => item.key === key);
  if (!preset) throw new Error("Choose an available template.");
  return structuredClone(preset);
}

/** Path of a template's bundled artwork. */
export function templateArtwork(key) {
  getTemplate(key);
  return `./assets/images/templates/${key}-art.webp`;
}

/**
 * A complete campaign built from a template, with a linked landing page, newsletter, and banner.
 * Used for previews and as the base of a new draft.
 */
export function buildTemplateCampaign(key, imageUrl = templateArtwork(key)) {
  const preset = getTemplate(key);
  const now = new Date().toISOString();
  const base = { createdAt: now, updatedAt: now, url: null };
  return {
    id: "template-campaign",
    name: preset.name,
    description: preset.description,
    isDraft: true,
    startDate: null,
    endDate: null,
    createdAt: now,
    updatedAt: now,
    assets: {
      landingPages: [
        {
          ...base,
          id: "template-landing",
          name: `${preset.brand} · Landing page`,
          meta: {
            templateKey: key,
            status: "draft",
            slug: `${key}-collection`,
            content: {
              hero: {
                title: preset.headline,
                subtitle: preset.subtitle,
                ctaText: preset.cta,
                logoUrl: "",
                imageUrl,
              },
              services: Object.fromEntries(
                preset.services.map(([title, desc], index) => [
                  `service${index + 1}`,
                  { title, desc },
                ]),
              ),
              testimonials: {
                test1: { quote: "", author: "" },
                test2: { quote: "", author: "" },
                test3: { quote: "", author: "" },
              },
              contact: {
                headline: "Let’s make something memorable.",
                ctaText: "Start a conversation",
                footerBusinessName: preset.brand,
              },
            },
            styles: {
              heroBgColor: preset.bg,
              heroTextColor: preset.text,
              heroCtaColor: preset.accent,
            },
            banners: { heroBannerId: "template-banner" },
          },
        },
      ],
      newsletters: [
        {
          ...base,
          id: "template-newsletter",
          name: `${preset.brand} · Announcement`,
          meta: {
            templateKey: key,
            status: "draft",
            content: {
              subject: preset.subject,
              preheader: preset.eyebrow,
              fromName: preset.brand,
              businessName: preset.brand,
              logoUrl: "",
              title: preset.headline,
              subtitle: preset.subtitle,
              heroImageUrl: imageUrl,
              heading: preset.offer,
              bodyText: preset.body,
              promoTitle: preset.promoTitle,
              promoText:
                "Make this template yours. Update the copy, imagery, and destination before sharing.",
              footerText: `${preset.brand} · Sample campaign. No email is sent.`,
              cta: {
                text: preset.cta,
                type: "landing",
                url: "",
                landingId: "template-landing",
              },
            },
            styles: {
              bgColor: "#ffffff",
              textColor: "#20372c",
              accentColor: preset.key === "launch" ? preset.accent : "#245942",
              promoBgColor: preset.promo,
            },
          },
        },
      ],
      banners: [
        {
          ...base,
          id: "template-banner",
          name: `${preset.brand} · Campaign banner`,
          meta: {
            templateKey: key,
            status: "draft",
            orientation: "landscape",
            background: { type: "image", color: preset.bg, imageUrl },
            content: { text: preset.offer, ctaText: preset.cta, ctaUrl: "" },
            styles: { fontFamily: "system", contentAlign: "center" },
            placements: {
              landingHero: true,
              landingInline: false,
              homepage: false,
              newsletter: false,
            },
          },
        },
      ],
    },
  };
}
