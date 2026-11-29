import {openInbox} from './common.js';
const header=document.querySelector('.header-actions');
if(header){const button=document.createElement('button');button.type='button';button.className='text-button trade-inbox-link';button.textContent='거래 메시지';button.onclick=openInbox;header.append(button);}
