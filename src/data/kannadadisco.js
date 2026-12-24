// Content of the KannadaDisco pages (/kannadadisco), moved here from the app's old WordPress site.
// Quotes stay in the language they were written in; the text around them is in src/locales/kannadadisco.js.
const image = (name, width, height) => ({ src: `/projects/kannadadisco/${name}`, width, height });

export const BASE = '/kannadadisco';

export const PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.prajwalmreddy.kannada_disco';
export const APP_STORE = 'https://apps.apple.com/in/app/kannadadisco/id6448619407';

export const FLYER = '/projects/kannadadisco/kannadadisco-flyer.pdf';
export const INTERVIEW = '/projects/kannadadisco/radio-mirchi-interview.mp3';

export const IMAGES = {
    logo: image('logo.jpg', 603, 615),
    appHome: image('app-home.png', 256, 465),
    notification: image('notification.jpg', 565, 993),
    googlePlay: image('google-play.png', 1080, 312),
    appStore: image('app-store.png', 1080, 312),
};

export const TESTIMONIALS = [
    {
        name: 'Anuradha',
        lang: 'kn',
        text: 'ಧನ್ಯವಾದಗಳು ಪ್ರಜ್ವಲ್, ಇತ್ತೀಚೆಗೆ ಕನ್ನಡ ಬಳಕೆ ಹಿಂದಿ ಹೇರಿಕೆ ನಡುವೆ, ಕನ್ನಡನಾಡಿಗೆ ನೀವು ಕೊಟ್ಟ ಕೊಡುಗೆ ಅಪ್ರತಿಮ. ಕನ್ನಡವನ್ನ ಅಳಿಸಲೇ ಬೇಕುಎಂದು ಪಣತೊಟ್ಟಿರುವರಿಗೆ ನಿಮ್ಮ ಕೊಡುಗೆ ಕನ್ನಡವೇ ಸತ್ಯ ಕನ್ನಡವೇ ನಿತ್ಯ ನಿರೂಪಿಸಿದೆ ಮತ್ತು ಈನುಡಿಯನ್ನು ಮುಂದುವರಿಸಬಹುದಾಗಿದೆ ಕನ್ನಡವೇ ನಿತ್ಯವಷ್ಟೇ ಅಲ್ಲಾ... ಪ್ರತಿ ಕ್ಷಣ ಕನ್ನಡವೇ ಪ್ರತಿ ಗಳಿಗೆ ನಿಮ್ಮನ್ನು ಹೆತ್ತ ನಿಮ್ಮತಂದೆ ತಾಯಿ ನಿಮ್ಮ ವಂಶಸ್ಥರು ಮತ್ತು ನಿಮಗೆ ಕನ್ನಡದ ಅರಿವು ತುಂಬದ ಪ್ರತಿಯೊಬ್ಬರಿಗೂ ನನ್ನ ಧನ್ಯವಾದಗಳು.ಇದನ್ನು ಪ್ರತಿಯೊಬ್ಬರಿಗೂ ತಲಪುವಹಾಗೆ ಮತ್ತು ಕನ್ನಡವನ್ನು ಬಳಸುವ ಹಾಗೆ ಮಾಡಿ.',
    },
    { name: 'Kavitha', lang: 'en', text: 'Already using! Helping me day to day in some way or other!' },
    {
        name: 'Geeta',
        lang: 'en',
        text: 'Congratulations Prajwal! We are proud of you. Blessed one! Lots of love n best wishes to you. ನಮ್ಮ ಕರ್ನಾಟಕದ ಹೆಮ್ಮೆಯ ಮಗು ಪ್ರಜ್ವಲ್.',
    },
    {
        name: 'Kumudha',
        lang: 'en',
        text: 'I am thankful for your wisdom towards social responsibility and enriching the language learning. My salute to your efforts!',
    },
    { name: 'Mamta', lang: 'en', text: 'Thanks Prajwal, this app will be very helpful for people like me.' },
    { name: 'Rajamani', lang: 'en', text: 'Wonderful, a great service to the community. Thanks Prajwal!' },
    {
        name: 'Shylaja',
        lang: 'en',
        text: "It's nice to know he is accepting, understanding and contributing for local community, so nice of him!",
    },
    {
        name: 'Majida',
        lang: 'en',
        text: 'KannadaDisco is such a good app. Kudos to you for making this. It is really helpful. The app is useful for not only the non Kannadigas but also for Kannada kids who find it difficult to learn Kannada.',
    },
];

// captionKey is a key in src/locales/kannadadisco.js
export const GALLERY = [
    {
        captionKey: 'galleryMinister',
        photos: [
            image('minister-presentation-1.jpg', 1166, 1600),
            image('minister-presentation-2.jpg', 1200, 1600),
            image('minister-presentation-3.jpg', 1200, 1600),
            image('minister-presentation-4.jpg', 1382, 1600),
        ],
    },
];
export const FELICITATION = image('kda-felicitation.jpg', 1288, 1600);
export const FLYER_PREVIEW = image('flyer.jpg', 1375, 1945);

export const LETTERS = [
    {
        captionKey: 'commendMinister',
        photos: [image('letter-minister-1.jpg', 1159, 1600), image('letter-minister-2.jpg', 1164, 1600)],
    },
    {
        captionKey: 'commendKda',
        photos: [image('letter-kda-1.jpg', 1131, 1600), image('letter-kda-2.jpg', 1131, 1600)],
    },
];

export const PRESS = [
    {
        name: 'Times of India',
        date: '2023-10-19',
        url: 'https://toistudent.timesofindia.indiatimes.com/news/newsmakers/prajwal-makes-app-for-the-love-of-mother-tongue/82396.html',
        image: image('press-times-of-india.jpg', 660, 387),
        text: [
            'Prajwal Makes App For The Love Of Mother Tongue.',
            'Upon his return from the US, his parents took him on road trips. When he visited many cultural and historical sites such as Belur, Halebidu, and Hampi, he felt the need to understand Kannada culture and literature better. This is what led Prajwal Reddy, a student of grade XII, Greenwood High School, Bengaluru, to create an app that makes Kannada easy for beginners.',
        ],
    },
    {
        name: 'MoneyControl News',
        date: '2023-09-16',
        url: 'https://www.moneycontrol.com/news/business/bengaluru-student-launches-kannadadisco-app-to-help-learn-kannada-11377211.html',
        image: image('press-moneycontrol.jpg', 770, 431),
        text: ['Bengaluru student launches ‘KannadaDisco’ app to help learn Kannada. A 17-year-old boy has developed a mobile application named ‘KannadaDisco’ to help people learn Kannada easily through bite-sized lessons daily.'],
    },
    {
        name: 'Education World',
        date: '2023-09-15',
        url: 'https://www.educationworld.in/prajwal-reddy-from-greenwood-high-creates-kannada-learning-app/',
        image: image('portrait.jpg', 800, 600),
        text: ['Prajwal Reddy from Greenwood High creates Kannada Learning App. Prajwal Reddy, a 12th-grade student at Greenwood High International School, has created the KannadaDisco mobile app for non-Kannada speakers to learn Kannada and its culture. The app is available on Android and iOS.'],
    },
    {
        name: 'Hindustan Times',
        date: '2023-09-15',
        url: 'https://epaper.hindustantimes.com/Home/ShareArticle?OrgId=159dc7e8934&imageview=0',
        image: image('press-hindustan-times.jpg', 1102, 1600),
        text: [
            'Bengaluru is a melting pot of different cultures. People from across India and the world, who do not belong to the city, call the IT hub their home. However, not many speak Kannada fluently, which tends to hamper communication at times, particularly in local markers and public transport. In a bid to bridge this language gap, Bengalurean Prajwal Reddy has come up with an application, KannadaDisco.',
            '“During research, I found out that Kannada literature has received the second highest number of Jnanpith Awards and I was awed by it. I spoke to people who did not know the language and noticed that many of them who were interested in learning did not know where to start. That is when the idea struck me to develop an app that facilitates easy language learning for everyone,” he tells us.',
        ],
    },
    {
        name: 'The New Indian Express',
        date: '2023-09-15',
        url: 'https://www.newindianexpress.com/states/karnataka/2023/sep/15/17-yr-olds-app-will-help-you-learn-kannada-2615008.html',
        image: image('press-new-indian-express.jpg', 494, 1024),
        text: [
            'Seventeen-year-old Prajwal Reddy has developed a mobile application to help non-Kannada speakers easily learn and converse in Kannada through daily bite-sized lessons. The KannadaDisco app is available on both Android and iOS App stores free of cost.',
            'The content of the course is easy to understand and can be accessed from anywhere and anytime without an internet connection. Individuals can also schedule their daily reminders to not miss their lessons.',
            'The app has different sections such as reading and pronunciation, ‘Word of the day’, vocabulary, grammar, and conversation phrase book which includes phrases one can use in the market, restaurants and government offices. The phrases are simple sentences in the Kannada language with their English translation to help the user interact, making it street-friendly.',
            'Moving from the US to Bengaluru at the age of 10, Reddy learned Kannada all by himself. He learnt the language over a period of 6-8 months by studying expansive modules.',
        ],
    },
    {
        name: 'Education Times',
        date: '2023-09-13',
        url: 'https://theeducationtimes.in/greenwood-high-student-develops-new-app-to-make-kannada-learning-easy/',
        image: image('kda-felicitation.jpg', 1288, 1600),
        text: [
            'In keeping with the vibrant intellectual and creative traditions of Greenwood High International School, 12th grade student Prajwal Reddy has developed a mobile application, known as KannadaDisco, for non-Kannada speakers to learn Kannada and its culture. The app is available on both Android and iOS App stores.',
            'During his research, he also got to know that Kannada literature had received the second highest number of Jnanpith awards and was amazed by this recognition, hence began his interest in Kannada. Being a lover of languages, he self-learned Kannada employing fundamentals of linguistic theory (for language acquisition) and through completing expansive modules over a period of 6-8 months.',
        ],
    },
    {
        name: 'The Hans India',
        date: '2023-09-11',
        url: 'https://www.thehansindia.com/hans/education-careers/prajwal-reddy-develops-new-app-to-make-kannada-learning-easy-821921',
        image: image('portrait.jpg', 800, 600),
        text: ['“In my journey of learning Kannada, I spoke to other Kannadigas who were in a similar position as me – people not brought up in India who didn’t have early exposure to the language. I was surprised to notice that many of them expressed minimal interest in learning the language because it was not required, while the interested others didn’t know where to start. That’s when the moment of inspiration struck and I got the idea of combining my interests in programming and languages to develop an application that teaches Kannada to non-Kannada speakers and thus integrate better into their adoptive homes in Karnataka,” says Prajwal.'],
    },
];

export const CLIPPINGS = [
    { name: 'Young Hans', date: '2023-09-12', image: image('press-young-hans.jpg', 736, 1024) },
    { name: 'Learning Trail', date: '2023-09-13', image: image('press-learning-trail.jpg', 701, 1024) },
    { name: 'Eenadu', date: '2023-09-12', image: image('press-eenadu.jpg', 1056, 500) },
];
