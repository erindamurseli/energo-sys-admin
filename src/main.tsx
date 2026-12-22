import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { FeedbackProvider } from './components/Feedback.tsx';
import './index.css';
import { AppLayout } from './layout/AppLayout.tsx';
import { SessionGate } from './layout/SessionGate.tsx';
import { ContentList } from './pages/ContentList.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { LeadDetail } from './pages/LeadDetail.tsx';
import { Leads } from './pages/Leads.tsx';
import { Media } from './pages/Media.tsx';
import { CrashScreen, NotFound } from './pages/Notices.tsx';
import { PageEdit } from './pages/PageEdit.tsx';
import { Pages } from './pages/Pages.tsx';
import { PostEdit } from './pages/PostEdit.tsx';
import { ProjectEdit } from './pages/ProjectEdit.tsx';
import { ServiceEdit } from './pages/ServiceEdit.tsx';
import { Services } from './pages/Services.tsx';
import { Settings } from './pages/Settings.tsx';
import { Taxonomy } from './pages/Taxonomy.tsx';
import { Users } from './pages/Users.tsx';

const titled = (title: string) => ({ title });

const router = createBrowserRouter([
  {
    element: (
      <FeedbackProvider>
        <SessionGate>
          <AppLayout />
        </SessionGate>
      </FeedbackProvider>
    ),
    errorElement: <CrashScreen />,
    children: [
      { path: '/', element: <Dashboard />, handle: titled('Paneli') },
      { path: '/faqet', element: <Pages />, handle: titled('Faqet') },
      { path: '/faqet/:slug', element: <PageEdit />, handle: titled('Edito faqen') },
      { path: '/projektet', element: <ContentList key="projects" kind="projects" />, handle: titled('Projektet') },
      { path: '/projektet/shto', element: <ProjectEdit />, handle: titled('Shto projekt') },
      { path: '/projektet/kategorite', element: <Taxonomy key="project" kind="project" />, handle: titled('Kategoritë e projekteve') },
      { path: '/projektet/:id', element: <ProjectEdit />, handle: titled('Edito projektin') },
      { path: '/blogu', element: <ContentList key="posts" kind="posts" />, handle: titled('Blogu') },
      { path: '/blogu/shto', element: <PostEdit />, handle: titled('Shto artikull') },
      { path: '/blogu/kategorite', element: <Taxonomy key="blog" kind="blog" />, handle: titled('Kategoritë e blogut') },
      { path: '/blogu/etiketat', element: <Taxonomy key="tags" kind="tags" />, handle: titled('Etiketat') },
      { path: '/blogu/:id', element: <PostEdit />, handle: titled('Edito artikullin') },
      { path: '/sherbimet', element: <Services />, handle: titled('Shërbimet') },
      { path: '/sherbimet/:slug', element: <ServiceEdit />, handle: titled('Edito shërbimin') },
      { path: '/kerkesat', element: <Leads />, handle: titled('Kërkesat / Oferta') },
      { path: '/kerkesat/:id', element: <LeadDetail />, handle: titled('Kërkesa') },
      { path: '/media', element: <Media />, handle: titled('Media') },
      { path: '/cilesimet', element: <Settings />, handle: titled('Cilësimet') },
      { path: '/perdoruesit', element: <Users />, handle: titled('Përdoruesit') },
      { path: '*', element: <NotFound />, handle: titled('Nuk u gjet') },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
