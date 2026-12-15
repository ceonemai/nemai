/*
 * Homepage copy, English (default). Source: NEM AI Website v2 Developer Brief, 14 Dec 2026.
 * `needed` marks content still to be supplied; those render as visible placeholders.
 * Thai copy goes in home.th.js with the same shape.
 */
const en = {
  lang: "en",
  meta: {
    title: "NEM AI | Your Personal Health AI",
    description:
      "NEM AI is your Personal Health AI. Build your health profile, connect Apple Health and get personalized insights and guidance on iPhone.",
  },
  ui: {
    languageLabel: "Language",
    placeholder: "Placeholder",
    screenshotNeeded: "Screenshot needed",
  },
  download: {
    badgeAlt: "Download on the App Store",
    comingSoon: "Coming soon to the App Store",
    soonTag: "Coming soon",
    notifyLabel: "Get an email when NEM AI is on the App Store",
    emailPlaceholder: "Your email",
    notifyButton: "Notify me",
    notifySending: "Sending…",
    notifyDone: "Thanks. We'll email you when NEM AI is on the App Store.",
    notifyDuplicate: "This email is already on the list.",
    notifyError: "That didn't go through. Check the email address and try again.",
    android: "NEM AI is on iPhone now. Android is coming later.",
    androidNotifyLabel: "Get an email when NEM AI comes to Android",
    available: "Available on iPhone.",
    qrCaption: "Scan to download on iPhone",
  },
  hero: {
    headline: "Your Personal Health AI",
    tagline: "Your health, understood.",
    description:
      "Understand your health, connect your health data, and get personalized AI insights to make more informed health decisions.",
    primary: "Download NEM AI",
    secondary: "See how it works",
    numiHello: "Hi, I'm Numi!",
    screenAlt: "NEM AI home screen with today's readiness, recovery and strain scores and a prompt to ask about your day",
  },
  meet: {
    headline: "Meet NEM AI",
    intro:
      "NEM AI brings your personal health profile, connected health data and everyday health questions together to provide personalized insights and guidance.",
    pillars: ["Personal Health Profile", "Health Data", "Health Guidance"],
    cards: [
      {
        title: "Chat with NEM Intelligence, your Personal Health AI.",
        body: "Ask health questions in plain language. Get personalized guidance based on the health information you choose to share.",
        screen: "chat",
        alt: "NEM AI chat answering “How can I improve my sleep quality?” using the person's recent sleep data",
      },
      {
        title: "Understand your health patterns.",
        body: "Explore your available health metrics, trends and daily scores, with insights into what changes and why they may matter.",
        screen: "home",
        alt: "NEM AI health dashboard with readiness, recovery and strain scores and wearable sleep and step data",
      },
      {
        title: "Guidance when it matters.",
        body: "Get practical, personalized health guidance, including support for situations where timely decisions are important.",
        screen: "chatGuidance",
        alt: "NEM AI chat listing practical steps for better sleep, such as a consistent schedule and a relaxing bedtime routine",
      },
      {
        title: "Connect your health data.",
        body: "Connect Apple Health and supported data sources to bring your health information together in one place.",
        needed: "Apple Health connection screen",
      },
    ],
  },
  how: {
    headline: "How NEM AI works",
    steps: [
      {
        title: "Build your health profile.",
        body: "Create your health profile so NEM AI can personalize its guidance based on your health background.",
        needed: "Health profile setup screen",
      },
      {
        title: "Connect your health data.",
        body: "Connect your health data from supported devices and applications. Bring your health information together in one place.",
        needed: "Apple Health / data sources screen",
      },
      {
        title: "Get insights made for you.",
        body: "Explore your health metrics, understand what changes over time, and get AI guidance based on your personal health context.",
        screen: "home",
        alt: "NEM AI home screen with daily scores and a personal note that recovery is lower than usual",
      },
    ],
  },
  intelligence: {
    label: "PERSONAL HEALTH INTELLIGENCE",
    headline: "Your health data deserves to make sense.",
    description:
      "Your health information is more than individual numbers and measurements. NEM AI brings your personal health profile and connected health data together to help you understand your health patterns and turn complex information into meaningful insights.",
    highlights: [
      { title: "Understand your health.", body: "Explore your health metrics, daily scores and trends in one place. Get a clearer picture of what your data means and how your health changes over time." },
      { title: "Insights that understand you.", body: "NEM AI uses your personal health profile and available health information to provide insights and guidance relevant to you, rather than relying on generic information alone." },
      { title: "Connect the bigger picture.", body: "Bring information from supported health data sources together to build a more complete picture of your health." },
      { title: "Your Personal Health AI.", body: "Ask questions in natural language and explore your health with an AI companion that can use the personal health context you choose to share." },
    ],
    supporting: "From individual measurements to meaningful insights, make your health information work for you.",
    dashboardAlt: "NEM AI Your Health dashboard with daily scores and wearable data",
    chatAlt: "NEM AI answering a personalized sleep question with the person's own sleep data",
    trendNeeded: "Health metric trend screen (e.g. Sleep detail)",
  },
  privacy: {
    label: "PRIVACY & TRUST",
    headline: "Your health is personal. That matters.",
    description:
      "Your health information deserves thoughtful care. At NEM AI, we believe that understanding your health should never mean losing control of your personal information. We approach privacy, data protection and responsible AI as essential parts of building a personal health experience you can trust.",
    highlights: [
      { title: "You stay in control.", body: "Choose which health information and data sources you allow NEM AI to access. You can manage the permissions you grant through the app and your connected services." },
      { title: "Thoughtful data management.", body: "NEM AI is designed to bring together information from your personal health profile and authorized data sources through secure synchronization." },
      { title: "Privacy by design.", body: "We consider privacy and data protection throughout the product development process, including how personal information is accessed, transmitted and stored." },
      { title: "Responsible AI.", body: "NEM AI provides AI-powered health information and guidance to help you make more informed decisions. It is not a replacement for professional medical advice, diagnosis or treatment." },
    ],
    supporting: "Your health information belongs to you. Trust and transparency should be part of every interaction.",
    button: "Explore our Privacy Policy",
    needed: "Apple Health permission screen",
    healthDataChip: "Health data on",
  },
  emergency: {
    label: "EMERGENCY HEALTH INTELLIGENCE",
    headline: "Because timing can make all the difference.",
    description:
      "In health-related situations, knowing what to do and when to seek help can matter. NEM AI brings an emergency medicine perspective into personal health intelligence, helping people better understand symptoms, recognize potentially urgent situations and consider appropriate next steps. Our approach combines AI technology with an understanding of emergency medicine to make health guidance more accessible when timely decisions matter.",
    highlights: [
      { title: "Understand what matters.", body: "Get help understanding symptoms and health concerns, with guidance informed by the context you choose to share." },
      { title: "Recognize when to act.", body: "Learn about warning signs that may require urgent medical attention and understand when it is important to seek professional help." },
      { title: "Guidance for better decisions.", body: "Receive clear, understandable information that helps you consider appropriate next steps instead of navigating uncertainty alone." },
    ],
    levelsTitle: "Urgency levels in the app",
    levels: [
      { level: 1, color: "red", name: "Emergency" },
      { level: 2, color: "orange", name: "High risk" },
      { level: 3, color: "yellow", name: "Medical attention needed" },
      { level: 4, color: "green", name: "Non-urgent" },
      { level: 5, color: "white", name: "Self-care" },
    ],
    levelWord: "Level",
    supporting:
      "Emergency medicine is part of our foundation. Our goal is to make useful health intelligence more accessible before, during and beyond critical moments.",
    noticeTitle: "Health notice",
    notice:
      "NEM AI does not provide emergency medical services, diagnose medical conditions or replace healthcare professionals. If you believe you are experiencing a medical emergency, contact your local emergency services or seek immediate medical attention.",
    noticeLink: "Read the full health notice",
    noticePath: "/health-notice",
    needed: "Chat with guidance and an urgency level",
  },
  about: {
    label: "ABOUT US",
    headline: "Building a more intelligent future for personal health.",
    description:
      "NEM AI was founded on a simple belief: everyone deserves a better way to understand their health. Healthcare information is becoming more accessible, and people are generating more personal health data than ever before. Yet making sense of that information and knowing what to do with it can still be challenging. With roots in emergency medicine and a vision for more personalized healthcare, we are building an AI-powered platform that brings personal health information, connected data and intelligent guidance together.",
    mission: { title: "Our mission", body: "To make personal health intelligence accessible to everyone, empowering people to better understand their health and make more informed decisions." },
    vision: { title: "Our vision", body: "A future where everyone has access to a personal health AI that understands their health context and helps them navigate their health journey." },
    direction: {
      title: "Long-term direction",
      body: "We envision NEM AI becoming a connected personal health intelligence platform, bringing together health data, AI technology and personalized insights to support people throughout their lives. We are starting with personal health profiles, connected health data and AI-powered guidance, with a long-term commitment to making healthcare more understandable, personalized and accessible.",
    },
    closing:
      "We believe the future of healthcare should not only be about treating illness. It should also be about helping people understand, manage and take ownership of their health.",
    teamTitle: "The team",
    teamNeeded: "Founder and team photos, names, roles and emergency medicine background",
    milestonesTitle: "Milestones",
    milestonesNeeded: "Company milestones",
  },
  faq: {
    headline: "Questions, answered",
    items: [
      { q: "What is NEM AI?", a: "NEM AI is your Personal Health AI: a mobile app that brings your health profile, connected health data and an AI assistant together to give you personalized insights and guidance." },
      { q: "Is NEM AI a doctor? Can it diagnose me?", a: "No. NEM AI gives health information and guidance to help you make more informed decisions. It does not diagnose conditions or replace a healthcare professional." },
      { q: "What should I do in an emergency?", a: "Contact your local emergency services or go to the nearest emergency department. Do not wait for an app." },
      { q: "Which devices work with NEM AI?", a: "NEM AI is available on iPhone and connects with Apple Health. An Android version is planned." },
      { q: "Is NEM AI free?", needed: "What is free at launch and what will be part of Plus or Pro" },
      { q: "Where is my health data stored, and can I delete it?", needed: "Storage, security and account deletion answer" },
      { q: "Which languages does NEM AI support?", needed: "Supported languages" },
      { q: "I bought a Priority Pass on the web app. What happens now?", a: "You can keep using the web app at app.nemai.io.", needed: "What happens to Priority Passes when subscriptions start" },
    ],
  },
  final: {
    label: "YOUR HEALTH, UNDERSTOOD.",
    headline: "Meet your Personal Health AI.",
    description:
      "Your health journey is unique. Start understanding it with NEM AI. Build your health profile, connect your health data and discover personalized insights with your own Personal Health AI.",
    supporting: "Your health. Your data. Your personal AI.",
  },
  healthNotice: {
    title: "Health Notice",
    metaTitle: "Health Notice | NEM AI",
    body: [
      "NEM AI provides AI-powered health information and guidance to help you make more informed decisions about your health.",
      "NEM AI is not a doctor, does not diagnose medical conditions and does not provide treatment or emergency medical services. Always talk to a qualified healthcare professional about your health.",
      "If you think you are having a medical emergency, contact your local emergency services or go to the nearest emergency department straight away.",
    ],
    back: "Back to the homepage",
    home: "/",
  },
};

export default en;
