import './fonts.css';
import './download.css';
import logo from '../assets/sprites/mascot/mascot_logo_ring.png';

const V = __APP_VERSION__;
const base = 'https://github.com/israelb014/plishat-hatarnegolot/releases/latest/download/';
document.getElementById('logo').src = logo;
document.getElementById('ver').textContent = V;
document.getElementById('dl-win').href = base + `plishat-hatarnegolot-${V}-setup.exe`;
document.getElementById('dl-linux').href = base + `plishat-hatarnegolot-${V}.AppImage`;
document.getElementById('dl-android').href = base + `plishat-hatarnegolot-${V}.apk`;
