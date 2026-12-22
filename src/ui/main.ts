import { initSettingsDialog } from './dialog/settings-dialog';
import { initActions } from './screens/actions';
import { refreshScreen } from './screens/session';
import { startScreen } from './screens/start-screen';
import './style.css';

initActions();
initSettingsDialog(refreshScreen);
startScreen();
