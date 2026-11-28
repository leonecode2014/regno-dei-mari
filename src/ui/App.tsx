import { TopBar, RaidBar, QuestBox, BottomBar, PlaceHint, Toasts, Modal } from './Hud';
import { SidePanel } from './Panels';
import { Lobby } from './Lobby';

export default function App() {
  return (
    <>
      <TopBar />
      <RaidBar />
      <SidePanel />
      <QuestBox />
      <PlaceHint />
      <BottomBar />
      <Toasts />
      <Modal />
      <Lobby />
    </>
  );
}
