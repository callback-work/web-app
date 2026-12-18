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

export const ROUTES: AppRoute[] = [
  { path: '/today', component: TodayPage },
  { path: '/week', component: WeekPage },
  { path: '/prep/$id', component: PrepPage },
  { path: '/test/$id', component: TestHelpPage },
  { path: '/memory', component: MemoryPage },
  { path: '/offer/$id', component: OfferPage },
  { path: '/targets', component: TargetsPage },
  { path: '/targets/$id', component: TargetPage },
  { path: '/company/$name', component: CompanyPage },
  { path: '/finish', component: FinishPage },
  { path: '/vacancies', component: VacanciesPage },
  { path: '/vacancies/$id', component: VacancyPage },
  { path: '/adapt/$vacancyId', component: VacancyStep },
  { path: '/adapt/$vacancyId/questions', component: QuestionsStep },
  { path: '/adapt/$vacancyId/generate', component: GenerateStep },
  { path: '/adapt/$vacancyId/package', component: PackageStep },
  { path: '/tracker', component: TrackerPage },
  { path: '/tracker/$id', component: ApplicationPage },
  { path: '/stats', component: StatsPage },
  { path: '/resumes', component: ResumesPage },
  { path: '/resumes/$id', component: ResumeReviewPage },
  { path: '/resumes/$id/relocate', component: RelocatePage },
  { path: '/profile/autosearch', component: AutosearchPage },
  { path: '/mail/connect', component: ConnectPage },
  { path: '/plans', component: PlansPage },
  { path: '/help', component: HelpPage },
  { path: '/status-lines', component: StatusLinesPage },
  ...(import.meta.env.DEV ? [{ path: '/screens', component: ScreensPage }] : []),
  {
    path: '/settings', component: SettingsLayout,
    children: [
      { path: '/', component: () => <Navigate to="/settings/mail" replace /> },
      { path: 'mail', component: MailSettings },
      { path: 'profile', component: ProfileSettings },
      { path: 'sources', component: SourcesSettings },
      { path: 'notifications', component: NotificationsSettings },
      { path: 'models', component: ModelsSettings },
      { path: 'plan', component: PlanSettings },
      { path: 'privacy', component: PrivacySettings },
      { path: 'appearance', component: AppearanceSettings },
      { path: 'language', component: LanguageSettings },
      { path: 'about', component: AboutSettings },
    ],
  },
  { path: '/settings/privacy/log', component: LogPage },
  { path: '/welcome', layout: 'bare', component: LandingPage },
  { path: '/pay', layout: 'bare', component: PayPage },
  { path: '/letters', layout: 'bare', component: LettersPage },
  { path: '/check', layout: 'bare', component: CheckPage },
  { path: '/start', layout: 'bare', component: StartPage },
  { path: '/no-data', layout: 'bare', component: NoDataPage },
  { path: '/mail/consent', layout: 'bare', component: ConsentPage },
  { path: '/mail/collect', layout: 'bare', component: CollectPage },
  { path: '/mail/review', layout: 'bare', component: ReviewPage },
  { path: '/extension', layout: 'bare', component: ExtensionPage },
];
