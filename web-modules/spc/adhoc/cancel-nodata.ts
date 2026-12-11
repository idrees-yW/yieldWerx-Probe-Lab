import { clickName, rect } from '../src/core/spcDesktop';
import { query } from '../src/core/db';
clickName('Cancel', 'yieldWerx', 2500);
console.log('prompt open', !!rect('Cancel', 'yieldWerx'), 'settings open', !!rect('SPC Settings'), 'templates', JSON.stringify(query('select Id from SpcTemplate')));
