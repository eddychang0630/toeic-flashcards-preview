const POS_GUIDE = [
  {
    name: '名詞',
    pos: 'n.',
    position: '以名詞為核心的片語可以當主詞、動詞的受詞，或介系詞的受詞，例如 The courier arrived 裡的 the courier、packed the parcel 裡的 the parcel，以及 at the counter 裡的 the counter。',
    endings: [
      ['-tion / -sion', 'reservation, decision'],
      ['-ment', 'shipment, payment'],
      ['-ness', 'readiness, promptness'],
      ['-ty / -ity', 'safety, flexibility'],
      ['-ure', 'closure, failure'],
      ['-ship', 'membership, partnership'],
      ['-ance / -ence', 'attendance, preference'],
      ['-cy / -ency', 'privacy, efficiency'],
      ['-ing', 'training, shipping']
    ]
  },
  {
    name: '形容詞',
    pos: 'adj.',
    position: '形容詞常放在名詞前修飾名詞，也可接在 be、seem 等連綴動詞後描述主詞，例如 a secure locker 和 The locker seems secure。',
    endings: [
      ['-ic / -ical', 'electronic, practical'],
      ['-ful', 'helpful, useful'],
      ['-ous', 'courteous, spacious'],
      ['-ive', 'defective, productive'],
      ['-able / -ible', 'reliable, eligible'],
      ['-ary', 'temporary, voluntary'],
      ['-ery', 'watery, powdery'],
      ['-ent / -ient', 'urgent, efficient'],
      ['-ing / -ed', 'confusing, damaged']
    ]
  },
  {
    name: '動詞',
    pos: 'v.',
    position: '動詞在句中表示動作或狀態，陳述句裡常出現在主詞後，例如 We inspect the equipment 裡的 inspect。can、must 等情態助動詞後接動詞原形，例如 can inspect。',
    endings: [
      ['-ize', 'authorize, organize'],
      ['-en', 'widen, shorten'],
      ['-ify', 'notify, simplify'],
      ['-ate', 'accommodate, coordinate']
    ]
  },
  {
    name: '副詞',
    pos: 'adv.',
    position: '副詞可修飾動詞、形容詞或其他副詞，例如 ship immediately、highly efficient、very slowly。句中的位置會隨修飾對象而變。',
    endings: [
      ['-ly', 'promptly, carefully']
    ]
  }
];

const POS_EXCEPTIONS = [
  '先找單字在句中的位置，再看它修飾什麼或擔任什麼成分。字尾拼法只能提供線索。',
  '拼法同樣以 -ate 結尾的字可有不同詞性，例如動詞 accommodate、形容詞 private 和名詞 candidate。',
  '以 -ly 結尾的 friendly 在 a friendly reminder 裡是形容詞。fast 在 work fast 裡是副詞。',
  '看到 -ing 或 -ed 時，要看整個用法。regular training 的 training 是名詞，are training 的 training 是動詞形式。damaged crates 的 damaged 用來修飾名詞，They damaged a crate 裡的 damaged 是過去式動詞。',
  'watery 和 powdery 裡加上的形容詞字尾是 -y。bakery 也以 -ery 結尾，詞性是名詞。',
  '同一個字可能有不只一種詞性。a refund 裡的 refund 是名詞，refund the fee 裡的 refund 是動詞。'
];

const POS_TIPS = new Map([
  ['reservation', 'a hotel reservation 是 made 的受詞，reservation 是這個名詞片語的中心，表示一筆預訂。'],
  ['refund', 'a refund 是 issued 的受詞，這裡的 refund 是名詞，指退還的款項。refund the fee 裡的 refund 可以作動詞。'],
  ['deadline', 'The deadline for submitting travel receipts 是整句的主詞，deadline 是這個名詞片語的中心。'],
  ['invoice', 'an invoice 是 sent 的直接受詞，這裡的 invoice 是名詞，指一張請款單。invoice a client 裡的 invoice 可以作動詞。'],
  ['applicant', 'each 後接單數可數名詞，each applicant 指每一位應徵者，也是整句的主詞。'],
  ['receipt', 'the receipt 是 keep 的受詞，這裡的 receipt 是名詞，指付款後拿到的收據。'],
  ['shipment', 'The next shipment of replacement parts 是 will arrive 的主詞，shipment 是名詞，指將送達的那批貨。'],
  ['notify', 'Please notify 是請求句，notify 用原形作動詞。notify A of B 表示把 B 這件事通知 A。'],
  ['inventory', 'our inventory 是 check 的受詞，inventory 在這裡是名詞，指庫存。inventory the supplies 裡的 inventory 可以作動詞，表示盤點。'],
  ['postpone', 'had to 後接動詞原形 postpone，表示必須把訓練延後。'],
  ['renew', 'plans to renew 裡的 to 後接動詞原形 renew，這裡指續簽租約。'],
  ['warehouse', 'in a warehouse 裡的 warehouse 是名詞，跟著冠詞 a 表示存放物資的地點。warehouse the crates 裡的 warehouse 可以作動詞，表示把貨箱入庫。'],
  ['inspection', 'its safety inspection 是 passed 的受詞，inspection 是名詞，指設備接受的安全檢查。'],
  ['itinerary', 'The itinerary 是 includes 的主詞，itinerary 在此是名詞，指寫有拜訪和參觀安排的行程表。'],
  ['eligible', 'eligible 放在 are 後面作形容詞，描述員工符合資格。for the travel allowance 說明符合哪一項津貼的資格。'],
  ['authorize', 'can 後接動詞原形 authorize，the purchase of new equipment 是它的受詞，說明主管可以核准的事項。'],
  ['accommodate', 'can 後接動詞原形 accommodate，這裡用來說明主會議室最多可以容納多少人。'],
  ['defective', 'defective 在 products 前作形容詞，指出可以更換的是有瑕疵的商品。'],
  ['promptly', 'promptly 是修飾 responds 的副詞，表示客服團隊回覆得很快。'],
  ['mandatory', 'mandatory 放在 is 後面作形容詞，說明主詞 Safety training 是必須接受的訓練。']
]);
