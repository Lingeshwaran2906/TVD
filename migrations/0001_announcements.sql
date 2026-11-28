CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title_en TEXT NOT NULL,
  title_ta TEXT NOT NULL,
  body_en TEXT NOT NULL,
  body_ta TEXT NOT NULL,
  date TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('normal', 'urgent')),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_announcements_created_at
  ON announcements(created_at DESC);

INSERT OR IGNORE INTO announcements
  (id, title_en, title_ta, body_en, body_ta, date, priority, active)
VALUES
  ('ann-1',
   'Online Darshan Slot Bookings Open for Upcoming Months',
   'வரவிருக்கும் மாதங்களுக்கான ஆன்லைன் தரிசன முன்பதிவு துவங்கியது',
   'Devotees are requested to reserve their darshan slots online in advance to ensure smooth queue management and tranquility in the celestial hall.',
   'பக்தர்கள் நெரிசலின்றி அமைதியான முறையில் தரிசனம் செய்ய தங்களின் தரிசன நேரங்களை முன்கூட்டியே பதிவு செய்து கொள்ளுமாறு கேட்டுக்கொள்ளப்படுகிறார்கள்.',
   '2026-11-08', 'urgent', 1),
  ('ann-2',
   'Official Deity Identity Reminder',
   'ஸ்ரீ திலகா விஷ்ணுவின் அதிகாரப்பூர்வ திருவுருவ அறிவிப்பு',
   'TVD – Thilagavishnu Devasthanam honors the authoritative original photograph of Sri Thilaga Vishnu (திலகா விஷ்ணு). Devotees are requested to maintain traditional decorum.',
   'திலகவிஷ்ணு தேவஸ்தானத்தில் அருளும் ஸ்ரீ திலகா விஷ்ணுவின் அதிகாரப்பூர்வ திருவுருவ படமே முழுமையான அடையாளமாகும். பாரம்பரிய முறைப்படி பக்தர்கள் வழிபட வேண்டுகிறோம்.',
   '2026-11-05', 'normal', 1),
  ('ann-3',
   'Donation Advisory: Online Payment Collection Pending Authorization',
   'காணிக்கை அறிவிப்பு: நேரடி ஆன்லைன் பணப்பரிவர்த்தனை நிறுத்தம்',
   'Devotees are informed that online payment processing is kept disabled until official statutory clearances are complete. Beware of any unauthorized intermediaries.',
   'அதிகாரப்பூர்வ அனுமதிகள் நிறைவடையும் வரை ஆன்லைன் நிதி வசூல் தற்காலிகமாக நிறுத்தி வைக்கப்பட்டுள்ளது. போலியான இடைத்தரகர்களை நம்ப வேண்டாம்.',
   '2026-11-02', 'normal', 1);
