import Page from '../components/Page';

export default function About() {
  return (
    <Page title="About" subtitle="Bloom — Manifestation App for Your Dreams">
      <div className="card">
        <div className="card-body space-y-4 text-sm leading-relaxed">
          <p>
            <strong>Bloom</strong> is a manifestation app designed as a gift — a personal space to visualize your dreams,
            affirm your worth, cultivate gratitude, and pursue your deepest goals. Built with a clean, white
            Google-inspired UI, it helps you create the life you imagine.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
            <div className="bg-google-50 border border-google-200 rounded-lg p-4">
              <h4 className="font-semibold text-google-800 mb-2">🌟 Vision Boards</h4>
              <p className="text-google-700 text-sm">Create visual manifestation boards with sections for Health, Wealth, Love, Career, and Spirituality. Drag and drop images, affirmations, and goals.</p>
            </div>
            <div className="bg-googleSuccess-50 border border-googleSuccess-200 rounded-lg p-4">
              <h4 className="font-semibold text-googleSuccess-800 mb-2">✨ Daily Affirmations</h4>
              <p className="text-googleSuccess-700 text-sm">Schedule affirmations by category (health, wealth, love, career, spiritual) with cron-like timing for morning reminders.</p>
            </div>
            <div className="bg-googleWarning-50 border border-googleWarning-200 rounded-lg p-4">
              <h4 className="font-semibold text-googleWarning-800 mb-2">🙏 Gratitude Journal</h4>
              <p className="text-googleWarning-700 text-sm">Record daily gratitudes with mood tags and photo attachments. Build a habit of appreciation.</p>
            </div>
            <div className="bg-googleDanger-50 border border-googleDanger-200 rounded-lg p-4">
              <h4 className="font-semibold text-googleDanger-800 mb-2">🎯 Dream Goals</h4>
              <p className="text-googleDanger-700 text-sm">Break down big dreams into milestones with target dates. Track progress from active to completed.</p>
            </div>
          </div>
          <p className="text-google-600">
            <strong>Privacy-first:</strong> All data lives on your device. No cloud, no tracking, no accounts required.
            Export your data anytime as JSON.
          </p>
        </div>
      </div>
    </Page>
  );
}