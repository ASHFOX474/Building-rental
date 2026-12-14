import { createApp } from './app.js';
import { initDatabase } from './services/dbService.js';

const PORT = process.env.PORT || 4000;
const app = createApp();

initDatabase().catch(() => {});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
