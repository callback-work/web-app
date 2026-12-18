import type { ReactElement } from 'react';
import { Navigate } from '@tanstack/react-router';
import { TrackerPage, ApplicationPage, StatsPage } from '@/features/tracker';
import { PrepPage, FinishPage, TestHelpPage } from '@/features/events';
import { MemoryPage } from '@/features/memory';
import { OfferPage } from '@/features/offer';
import { SourcesSettings } from '@/features/sources';
import { TargetsPage, TargetPage } from '@/features/targets';
import { CompanyPage } from '@/features/company';
import { TodayPage, WeekPage } from '@/features/today';
import { VacanciesPage, VacancyPage } from '@/features/vacancies';
import { VacancyStep, QuestionsStep, GenerateStep, PackageStep } from '@/features/adaptation';
import { ModelsSettings } from '@/features/models';
import { SettingsLayout, LanguageSettings, AppearanceSettings } from '@/features/settings';
import { MailSettings, ConnectPage, ConsentPage, CollectPage, ReviewPage } from '@/features/mail';
import { NotificationsSettings } from '@/features/notifications';
import { PlansPage, PlanSettings, PayPage } from '@/features/billing';
import { PrivacySettings, LogPage, NoDataPage } from '@/features/privacy';
import { HelpPage, AboutSettings } from '@/features/help';
import { ResumesPage, ResumeReviewPage, CheckPage, RelocatePage } from '@/features/resumes';
import { ProfileSettings, AutosearchPage } from '@/features/profile';
import { StartPage } from '@/features/onboarding';
import { LandingPage, LettersPage } from '@/features/landing';
import { ExtensionPage } from '@/features/extension';
import { ScreensPage, StatusLinesPage } from '@/features/catalog';

type Page = () => ReactElement | null;

export interface AppRoute {
  path: string;
  layout?: 'shell' | 'bare';
  component: Page;
  children?: { path: string; component: Page }[];
}

/** Every route of the app. Screen IDs from the map are in the comments. */
export const ROUTES: AppRoute[] = [
  // D, E
  { path: '/today', component: TodayPage }, // D-01, D-02, D-04, E-02, E-06, O-04
  { path: '/week', component: WeekPage }, // D-03
  { path: '/prep/$id', component: PrepPage }, // E-03, F-18
  { path: '/test/$id', component: TestHelpPage }, // F-21
  { path: '/memory', component: MemoryPage }, // F-17
  { path: '/offer/$id', component: OfferPage }, // F-26
  { path: '/targets', component: TargetsPage }, // F-20
  { path: '/targets/$id', component: TargetPage },
  { path: '/company/$name', component: CompanyPage },
  { path: '/finish', component: FinishPage }, // E-08
  // V, A
  { path: '/vacancies', component: VacanciesPage }, // V-01, V-02
  { path: '/vacancies/$id', component: VacancyPage }, // V-03
  { path: '/adapt/$vacancyId', component: VacancyStep }, // A-01
  { path: '/adapt/$vacancyId/questions', component: QuestionsStep }, // A-02
  { path: '/adapt/$vacancyId/generate', component: GenerateStep }, // A-03
  { path: '/adapt/$vacancyId/package', component: PackageStep }, // A-04, A-05
  // T
  { path: '/tracker', component: TrackerPage }, // T-01, T-04, T-05
  { path: '/tracker/$id', component: ApplicationPage }, // T-02, T-03, E-01, E-04, E-05, E-06, E-07
  { path: '/stats', component: StatsPage }, // T-06
  // R, P
  { path: '/resumes', component: ResumesPage }, // R-01, R-02, R-04
  { path: '/resumes/$id', component: ResumeReviewPage }, // R-03, P-01
  { path: '/resumes/$id/relocate', component: RelocatePage }, // F-33
  { path: '/profile/autosearch', component: AutosearchPage }, // P-02
  // M
  { path: '/mail/connect', component: ConnectPage }, // M-01, M-04
  // B, H, S
  { path: '/plans', component: PlansPage }, // B-01, B-02
  { path: '/help', component: HelpPage }, // H-01, H-02
  { path: '/status-lines', component: StatusLinesPage }, // S-07
  // The index of every screen and state is for development: it switches demo states.
  ...(import.meta.env.DEV ? [{ path: '/screens', component: ScreensPage }] : []),
  {
    path: '/settings', component: SettingsLayout, // S-05
    children: [
      { path: '/', component: () => <Navigate to="/settings/mail" replace /> },
      { path: 'mail', component: MailSettings }, // N-01
      { path: 'profile', component: ProfileSettings }, // P-01
      { path: 'sources', component: SourcesSettings },
      { path: 'notifications', component: NotificationsSettings }, // N-02
      { path: 'models', component: ModelsSettings }, // B-04, B-05, B-06
      { path: 'plan', component: PlanSettings }, // B-03
      { path: 'privacy', component: PrivacySettings }, // X-01, X-03, X-04, X-05
      { path: 'appearance', component: AppearanceSettings },
      { path: 'language', component: LanguageSettings },
      { path: 'about', component: AboutSettings }, // H-03
    ],
  },
  { path: '/settings/privacy/log', component: LogPage }, // X-02
  // outside the shell
  { path: '/welcome', layout: 'bare', component: LandingPage }, // W-01
  { path: '/pay', layout: 'bare', component: PayPage }, // W-02
  { path: '/letters', layout: 'bare', component: LettersPage }, // W-03
  { path: '/check', layout: 'bare', component: CheckPage }, // F-24
  { path: '/start', layout: 'bare', component: StartPage }, // O-01, O-02, O-03
  { path: '/no-data', layout: 'bare', component: NoDataPage }, // S-06
  { path: '/mail/consent', layout: 'bare', component: ConsentPage }, // M-02
  { path: '/mail/collect', layout: 'bare', component: CollectPage }, // M-05
  { path: '/mail/review', layout: 'bare', component: ReviewPage }, // M-06
  { path: '/extension', layout: 'bare', component: ExtensionPage }, // EXT-01…06, M-03, S-03, S-04
];
