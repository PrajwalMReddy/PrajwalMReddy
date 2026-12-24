// The privacy policy and terms of the KannadaDisco app. English only: they are legal texts.
// The policy is PRIVACY.md in the KannadaDisco repository, word for word: change both together.
// The terms cover the app and these pages: change them if either starts doing something they don't say.
// Each entry is a paragraph, { heading } or { list }. A paragraph or list item is a string, or an array
// of strings, { strong } and { text, href } (a link).

export const PRIVACY = [
    'Last updated: 27 November 2026',
    'KannadaDisco is a free app for learning Kannada, made by Prajwal M Reddy. This policy covers the KannadaDisco apps on Google Play and the App Store.',
    { heading: 'What the app collects' },
    [{ strong: 'Nothing.' }, ' KannadaDisco has no accounts, no ads, no analytics and no tracking. It does not collect, store on a server, sell or share any personal information.'],
    { heading: 'What stays on your device' },
    'The app saves a few settings on your phone so it works the way you left it:',
    {
        list: [
            'the time you chose for the daily Word of the Day reminder',
            'which Word of the Day you are on, and the date it last changed',
        ],
    },
    'These never leave your device and are deleted when you uninstall the app.',
    { heading: 'Permissions' },
    {
        list: [
            [{ strong: 'Notifications' }, ": to remind you about the Word of the Day once a day. You can turn this off at any time in your phone's settings."],
            [{ strong: 'Internet' }, ': to load the rhyme videos in the Kids section.'],
        ],
    },
    { heading: 'Text-to-speech' },
    "When you tap a word to hear it, the app uses the text-to-speech voice built into your phone. KannadaDisco doesn't send the text anywhere itself.",
    { heading: 'YouTube videos' },
    [
        'The rhymes in the Kids section play videos from YouTube inside the app. When you play a video, YouTube provides it, and ',
        { text: "Google's Privacy Policy", href: 'https://policies.google.com/privacy' },
        ' applies to what YouTube collects. KannadaDisco does not receive any of that information.',
    ],
    { heading: 'Children' },
    'KannadaDisco has a section for children. Because the app collects no personal information, it collects none from children either.',
    { heading: 'Changes' },
    'If this policy changes, the new version will be posted here with a new date.',
    { heading: 'Contact' },
    [
        'Questions about this policy: open an issue at ',
        { text: 'https://github.com/PrajwalMReddy/KannadaDisco/issues', href: 'https://github.com/PrajwalMReddy/KannadaDisco/issues' },
    ],
];

export const TERMS = [
    'Last updated: 24 December 2026',
    'KannadaDisco is a free app for learning Kannada, made by Prajwal M Reddy. These terms cover the app and its pages at prajwalmreddy.com/kannadadisco. By using them, you agree to these terms.',
    { heading: 'Using the app' },
    'The app is free, with no accounts, no ads and nothing to buy. You may use it for your own learning, and to teach others.',
    { heading: 'What belongs to whom' },
    "The app's name, logo, lessons and text belong to Prajwal M Reddy. Please ask before you republish or sell them. You're welcome to link to these pages and share the flyer.",
    'The news articles, clippings and interview on these pages belong to their publishers. The rhyme videos in the app belong to the people who made them.',
    { heading: 'Other services' },
    [
        "The app plays rhyme videos from YouTube, and these pages link to news sites and the app stores. Each has its own terms, and KannadaDisco isn't responsible for what they show. ",
        { text: "YouTube's Terms of Service", href: 'https://www.youtube.com/t/terms' },
        ' apply when you play a video.',
    ],
    { heading: 'These pages' },
    "The pages use cookies only to remember your choice of light or dark mode and language. They count visits and measure page speed with Vercel, the service that hosts them. The contact form opens your own email app and doesn't store what you write.",
    [
        'What the app itself does with information is in the ',
        { text: 'Privacy Policy', href: '/kannadadisco/privacy-policy' },
        '.',
    ],
    { heading: 'No guarantees' },
    'The lessons are made with care, but they may contain mistakes, and people in different places speak Kannada differently. The app and these pages are provided as they are, without any guarantee that they are complete, correct or always available.',
    'As far as the law allows, Prajwal M Reddy is not liable for any loss that comes from using them. Nothing here limits rights that the law gives you.',
    { heading: 'Changes' },
    'If these terms change, the new version will be posted here with a new date.',
    { heading: 'Contact' },
    'Questions about these terms: write to prajwalmsreddy AT gmail DOT com.',
];
