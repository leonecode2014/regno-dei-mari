import { TopBar, RaidBar, QuestBox, BottomBar, PlaceHint, Toasts, Modal } from './Hud';
import { SidePanel } from './Panels';
import { Lobby } from './Lobby';
import { MapOverlay } from './MapOverlay';
import { BattleViewer } from './BattleViewer';
import { Chat } from './Chat';

export default function App() {
  return (
    <>
      <TopBar />
      <RaidBar />
      <SidePanel />
      <QuestBox />
      <Chat />
      <PlaceHint />
      <BottomBar />
      <Toasts />
      <MapOverlay />
      <BattleViewer />
      <Modal />
      <Lobby />
    </>
  );
}
