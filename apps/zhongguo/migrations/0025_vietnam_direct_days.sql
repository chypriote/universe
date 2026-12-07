-- Direct weekdays from Paris CDG (bit 0 = Monday). Hanoi: every day. Ho Chi Minh City: every day except Monday.
UPDATE airports SET direct_weekdays = 127 WHERE code = 'HAN';
UPDATE airports SET direct_weekdays = 126 WHERE code = 'SGN';
