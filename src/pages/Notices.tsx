import { useRouteError } from 'react-router';
import { Button, ButtonLink, Panel } from '../components/ui.tsx';

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <Panel>
      <div className="px-5 py-14 text-center">
        <h2 className="text-xl">{title}</h2>
        <p className="mx-auto mt-2 mb-6 max-w-md text-muted">{text}</p>
        <ButtonLink to="/">Kthehu te Paneli</ButtonLink>
      </div>
    </Panel>
  );
}

export const AdminsOnly = () => <Notice title="Vetëm për administratorët" text="Nëse ju duhet kjo pjesë, kërkojani një administratori." />;
export const NotFound = () => <Notice title="Faqja nuk u gjet" text="Kontrolloni adresën ose zgjidhni një pjesë nga menyja." />;

export function CrashScreen() {
  console.error(useRouteError());
  return (
    <main className="mx-auto max-w-lg p-8 text-center">
      <h1 className="text-xl">Ndodhi një gabim në panel</h1>
      <p className="mt-2 mb-6 text-muted">Rifreskoni faqen. Nëse përsëritet, njoftoni mbështetjen teknike.</p>
      <Button variant="primary" onClick={() => location.reload()}>Rifresko faqen</Button>
    </main>
  );
}
