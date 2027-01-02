# Modern Portfolio Website

A beautiful, modern, and responsive portfolio website built with React, Tailwind CSS, and Framer Motion.

## 🚀 Features

- ✨ Modern and clean design
- 🎨 Dark/Light mode with smooth transitions
- 📱 Fully responsive (mobile, tablet, desktop)
- 🎭 Advanced animations with Framer Motion
- ⚡ Optimized performance with code splitting
- 🎯 SEO-friendly
- ♿ Accessible (WCAG 2.1 compliant)
- 📧 Contact form with an inbox in the dashboard
- 🎧 Team Radio tour, project stories and interface sounds
- 🎛️ Dashboard to edit all content
- 🎨 Smooth scroll animations
- 💼 Portfolio filtering
- 🎵 Spotify playlist
- 📊 Skills visualization

## 🛠️ Tech Stack

- **Frontend Framework:** React 18+
- **Build Tool:** Vite
- **Styling:** Tailwind CSS 3+
- **Animations:** Framer Motion, AOS
- **Icons:** React Icons
- **Backend:** Vercel Functions, Supabase (database and storage)
- **Voice, sounds and covers:** ElevenLabs, generated once
- **Type Animation:** React Type Animation
- **Counter:** React CountUp
- **Toast Notifications:** React Toastify

## 📦 Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd portfolio-react
```

2. Install dependencies:
```bash
npm install
```

3. Create the tables in the Supabase SQL Editor. The SQL files are in `database/`, which is not in Git:
   ask the owner for `supabase_migration.sql`, `cleanup_and_update.sql` and `contact_messages.sql`, and run
   them in that order. The `site` storage bucket is created by the first save in the dashboard.

4. Copy `.env.example` to `.env.local` and fill it in. Add the same variables in Vercel
   (Settings > Environment Variables), then redeploy.

## 🎯 Development

Start the development server:
```bash
npm run dev
```

The site will be available at `http://localhost:3000`. The API does not run here, so the site shows the
content from `src/data`; run `npx vercel dev` instead to include the API and the dashboard.

## 🏗️ Build

Build for production:
```bash
npm run build
```

Preview production build:
```bash
npm run preview
```

## 📁 Project Structure

```
portfolio-react/
├── src/
│   ├── components/
│   │   ├── layout/         # Layout components (Navbar, Footer, Layout)
│   │   ├── sections/       # Page sections (Hero, About, Portfolio, etc.)
│   │   ├── ui/            # Reusable UI components (Button, Card, Modal, etc.)
│   │   └── animations/    # Animation components (FadeIn, SlideIn, Parallax)
│   ├── hooks/             # Custom React hooks
│   ├── context/           # React context (Theme)
│   ├── data/              # Static data (projects, services, testimonials)
│   ├── utils/             # Utility functions and constants
│   ├── App.jsx            # Main app component
│   ├── main.jsx           # Entry point
│   └── index.css          # Global styles
├── api/                   # Vercel Functions
├── public/                # Static assets
│   └── admin/             # Dashboard
├── index.html             # HTML template
├── tailwind.config.js     # Tailwind configuration
├── vite.config.js         # Vite configuration
└── package.json           # Dependencies and scripts
```

## 🎨 Customization

### Colors

Edit `tailwind.config.js` to change the color scheme:
```javascript
colors: {
  primary: '#your-color',
  secondary: '#your-color',
  // ... more colors
}
```

### Fonts

Update Google Fonts in `index.html` and `tailwind.config.js`

### Content

The content of every section is edited in the [dashboard](#️-dashboard). The files in `src/data` are the
starting values: they are used until something is saved, and whenever the server cannot be reached.

## 🎛️ Dashboard

Open `/admin`. The menu follows the sections of the site, and a saved change is live right away.

| To change | Go to |
|---|---|
| Texts, photos, technology logos, CV file | the page of that section |
| Projects, their covers, videos, films, app download (APK), screenshots and voice stories | 04. PORTFOLIO, then **Media** |
| Songs in the playlist | 07. PLAYLIST |
| What the Team Radio says, and the song it plays | TEAM RADIO |
| Click, typing and scroll sounds | SOUNDS |
| Password, link preview image, earlier versions | SETTINGS |

**ElevenLabs credits** are only used when you press **Record** or **Generate**. The result is stored in
Supabase Storage and visitors play that file. The buttons need `ELEVENLABS_API_KEY`; everything else
works without it.

**Forgot the password?** Run this in the Supabase SQL Editor:

```sql
UPDATE admin_users
SET password_hash = extensions.crypt('YOUR NEW PASSWORD', extensions.gen_salt('bf'))
WHERE username = 'admin';
```

## 🚀 Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Import project in Vercel
3. Deploy!

### Netlify

1. Build the project: `npm run build`
2. Drag and drop `dist` folder to Netlify
3. Configure redirects if needed

### Other Platforms

Build and deploy the `dist` folder to any static hosting service.

## ⚡ Performance

- Code splitting with React.lazy
- Image lazy loading
- Optimized bundle size
- Memoization with React.memo
- Debounced scroll events

## 📝 License

MIT License - feel free to use this for your own portfolio!

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

## 📧 Contact

Your Name - your.email@example.com

Project Link: [https://github.com/yourusername/portfolio](https://github.com/yourusername/portfolio)

---

Made with ❤️ and React
