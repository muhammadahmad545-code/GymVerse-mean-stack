import { unsavedGuard } from './shared/unsaved';
import { Routes } from '@angular/router';
import { roles, signedIn, signedOut } from './core/guards';

export const routes: Routes = [
  { path: '', title: '', loadComponent: () => import('./pages/home/home').then((m) => m.HomePage) },
  { path: 'plate-calculator', title: 'Plate calculator', loadComponent: () => import('./pages/calculator').then((m) => m.CalculatorPage) },
  { path: 'privacy', title: 'Privacy', loadComponent: () => import('./pages/privacy').then((m) => m.PrivacyPage) },
  { path: 'about', title: 'About', loadComponent: () => import('./pages/about/about').then((m) => m.AboutPage) },

  { path: 'programs', title: 'Programs', loadComponent: () => import('./pages/programs/program-list').then((m) => m.ProgramListPage) },
  { path: 'programs/:id', title: 'Program', loadComponent: () => import('./pages/programs/program-detail').then((m) => m.ProgramDetailPage) },
  { path: 'trainers', title: 'Trainers', loadComponent: () => import('./pages/trainers/trainer-list').then((m) => m.TrainerListPage) },
  { path: 'trainers/:id', title: 'Trainer', loadComponent: () => import('./pages/trainers/trainer-detail').then((m) => m.TrainerDetailPage) },
  { path: 'exercise-plans', title: 'Workout plans', data: { kind: 'exercise' }, loadComponent: () => import('./pages/plans/plan-list').then((m) => m.PlanListPage) },
  { path: 'exercise-plans/:id', title: 'Workout plan', data: { kind: 'exercise' }, loadComponent: () => import('./pages/plans/plan-detail').then((m) => m.PlanDetailPage) },
  { path: 'diet-plans', title: 'Diet plans', data: { kind: 'diet' }, loadComponent: () => import('./pages/plans/plan-list').then((m) => m.PlanListPage) },
  { path: 'diet-plans/:id', title: 'Diet plan', data: { kind: 'diet' }, loadComponent: () => import('./pages/plans/plan-detail').then((m) => m.PlanDetailPage) },
  { path: 'memberships', title: 'Memberships', loadComponent: () => import('./pages/memberships/memberships').then((m) => m.MembershipsPage) },
  { path: 'blog', title: 'Blog', loadComponent: () => import('./pages/blog/blog-list').then((m) => m.BlogListPage) },
  { path: 'blog/:slug', title: 'Blog', loadComponent: () => import('./pages/blog/blog-post').then((m) => m.BlogPostPage) },
  { path: 'gallery', title: 'Gallery', loadComponent: () => import('./pages/gallery/gallery').then((m) => m.GalleryPage) },
  { path: 'contact', title: 'Contact', loadComponent: () => import('./pages/contact/contact').then((m) => m.ContactPage) },
  { path: 'become-a-trainer', title: 'Become a trainer', loadComponent: () => import('./pages/apply/apply').then((m) => m.ApplyPage) },
  { path: 'newsletter/unsubscribe', title: 'Unsubscribe', loadComponent: () => import('./pages/newsletter/unsubscribe').then((m) => m.UnsubscribePage) },
  { path: 'notifications', title: 'Notifications', canActivate: [signedIn], loadComponent: () => import('./pages/notifications/notifications').then((m) => m.NotificationsPage) },

  {
    path: 'auth',
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'login' },
      { path: 'login', title: 'Sign in', canActivate: [signedOut], loadComponent: () => import('./pages/auth/login').then((m) => m.LoginPage) },
      { path: 'register', title: 'Join GymVerse', canActivate: [signedOut], loadComponent: () => import('./pages/auth/register').then((m) => m.RegisterPage) },
      { path: 'forgot-password', title: 'Forgot password', loadComponent: () => import('./pages/auth/forgot-password').then((m) => m.ForgotPasswordPage) },
      { path: 'reset-password/:token', title: 'Choose a new password', loadComponent: () => import('./pages/auth/reset-password').then((m) => m.ResetPasswordPage) },
      { path: 'verify-email/:token', title: 'Confirm your email', loadComponent: () => import('./pages/auth/verify-email').then((m) => m.VerifyEmailPage) },
    ],
  },

  {
    path: 'dashboard',
    canActivate: [signedIn],
    loadComponent: () => import('./pages/dashboard/dashboard-shell').then((m) => m.DashboardShell),
    children: [
      { path: '', title: 'My dashboard', loadComponent: () => import('./pages/dashboard/overview').then((m) => m.DashboardOverview) },
      { path: 'membership', title: 'My membership', loadComponent: () => import('./pages/dashboard/my-membership').then((m) => m.MyMembershipPage) },
      { path: 'saved', title: 'Saved', loadComponent: () => import('./pages/dashboard/saved').then((m) => m.SavedPage) },
      { path: 'referrals', title: 'Invite friends', loadComponent: () => import('./pages/dashboard/referrals').then((m) => m.ReferralsPage) },
      { path: 'messages', title: 'Messages', loadComponent: () => import('./pages/dashboard/messages').then((m) => m.MyMessagesPage) },
      { path: 'settings', title: 'Settings', loadComponent: () => import('./pages/dashboard/settings').then((m) => m.SettingsPage) },
    ],
  },

  {
    path: 'studio',
    canActivate: [roles('trainer', 'admin')],
    loadComponent: () => import('./pages/studio/studio-shell').then((m) => m.StudioShell),
    children: [
      { path: '', title: 'Trainer studio', loadComponent: () => import('./pages/studio/studio-overview').then((m) => m.StudioOverview) },
      { path: 'profile', title: 'Trainer profile', loadComponent: () => import('./pages/studio/studio-profile').then((m) => m.StudioProfilePage) },
      { path: 'programs', title: 'My programs', loadComponent: () => import('./pages/studio/studio-programs').then((m) => m.StudioProgramsPage) },
      { path: 'programs/new', canDeactivate: [unsavedGuard], title: 'New program', loadComponent: () => import('./pages/studio/program-editor').then((m) => m.ProgramEditorPage) },
      { path: 'programs/:id', canDeactivate: [unsavedGuard], title: 'Edit program', loadComponent: () => import('./pages/studio/program-editor').then((m) => m.ProgramEditorPage) },
      { path: 'plans', title: 'My plans', loadComponent: () => import('./pages/studio/studio-plans').then((m) => m.StudioPlansPage) },
      { path: 'plans/:kind/new', canDeactivate: [unsavedGuard], title: 'New plan', loadComponent: () => import('./pages/studio/plan-editor').then((m) => m.PlanEditorPage) },
      { path: 'plans/:kind/:id', canDeactivate: [unsavedGuard], title: 'Edit plan', loadComponent: () => import('./pages/studio/plan-editor').then((m) => m.PlanEditorPage) },
      { path: 'posts', title: 'My posts', loadComponent: () => import('./pages/studio/studio-posts').then((m) => m.StudioPostsPage) },
      { path: 'posts/new', canDeactivate: [unsavedGuard], title: 'New post', loadComponent: () => import('./pages/studio/post-editor').then((m) => m.PostEditorPage) },
      { path: 'posts/:id', canDeactivate: [unsavedGuard], title: 'Edit post', loadComponent: () => import('./pages/studio/post-editor').then((m) => m.PostEditorPage) },
      { path: 'inbox', title: 'Inbox', loadComponent: () => import('./pages/studio/studio-inbox').then((m) => m.StudioInboxPage) },
      { path: 'gallery', title: 'My photos', loadComponent: () => import('./pages/studio/studio-gallery').then((m) => m.StudioGalleryPage) },
    ],
  },

  {
    path: 'admin',
    canActivate: [roles('admin')],
    loadComponent: () => import('./pages/admin/admin-shell').then((m) => m.AdminShell),
    children: [
      { path: '', title: 'Admin', loadComponent: () => import('./pages/admin/admin-overview').then((m) => m.AdminOverview) },
      { path: 'users', title: 'Users', loadComponent: () => import('./pages/admin/admin-users').then((m) => m.AdminUsersPage) },
      { path: 'trainers', title: 'Trainer applications', loadComponent: () => import('./pages/admin/admin-trainers').then((m) => m.AdminTrainersPage) },
      { path: 'programs', title: 'All programs', loadComponent: () => import('./pages/admin/admin-programs').then((m) => m.AdminProgramsPage) },
      { path: 'posts', title: 'Blog review', loadComponent: () => import('./pages/admin/admin-posts').then((m) => m.AdminPostsPage) },
      { path: 'gallery', title: 'Gallery review', loadComponent: () => import('./pages/admin/admin-gallery').then((m) => m.AdminGalleryPage) },
      { path: 'members', title: 'Members and payments', loadComponent: () => import('./pages/admin/admin-members').then((m) => m.AdminMembersPage) },
      { path: 'memberships', title: 'Membership plans', loadComponent: () => import('./pages/admin/admin-memberships').then((m) => m.AdminMembershipsPage) },
      { path: 'messages', title: 'Gym inbox', loadComponent: () => import('./pages/admin/admin-messages').then((m) => m.AdminMessagesPage) },
      { path: 'newsletter', title: 'Newsletter', loadComponent: () => import('./pages/admin/admin-newsletter').then((m) => m.AdminNewsletterPage) },
      { path: 'outbox', title: 'Email outbox', loadComponent: () => import('./pages/admin/admin-outbox').then((m) => m.AdminOutboxPage) },
      { path: 'settings', title: 'Site settings', loadComponent: () => import('./pages/admin/admin-settings').then((m) => m.AdminSettingsPage) },
    ],
  },

  { path: '**', title: 'Page not found', loadComponent: () => import('./pages/not-found').then((m) => m.NotFoundPage) },
];
