import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
import '@fontsource/jetbrains-mono/400.css';
import '@vega-ui/theme-core';
import '@vega-ui/react/style.css';
import '@/shared/styles/theme.css';
import '@/shared/styles/vega-overrides.css';
import '@/shared/styles/app.css';
import '@/shared/ui/ui.css';
import '@/app/layout/shell.css';
import { openData } from '@/app/data';

// The data opens first: stores of features read it as their modules load.
// If the database can't be opened the app still starts, from memory.
void openData().catch((e) => console.error('[callback] local data did not open', e)).then(() => import('@/app/start'));
