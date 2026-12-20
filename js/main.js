/* Khởi động app */
import {register} from './core/router.js';
import {initTheme} from './core/theme.js';
import {initSearch} from './notes/search.js';
import {nLoad} from './notes/state.js';
import {initNotes, showNotes} from './notes/views.js';
import {load, loadPack, loadPrefs, quizState} from './quiz/state.js';
import {showResult} from './quiz/views/result.js';
import {showStart} from './quiz/views/start.js';
import {initTest, showTest} from './quiz/views/test.js';

initTheme();
register({start:showStart,test:showTest,result:showResult,notes:showNotes});
initTest();
initSearch();
initNotes();
nLoad();
loadPrefs();
loadPack();
quizState.session=load();
showStart();
