/*
  Sample conversations for the Messages tab.

  Messages sent in the browser are added to these (lib/chat.js); these seed
  ones never change. Times are on the demo clock (lib/format TODAY).
*/

export const seedChatMessages = [
  // Ani (student) and Armen (her React, JavaScript and Python teacher)
  { id: 'cm1', from: 't1', to: 's1', text: 'Hi Ani! The props section of your Component Library task came out really well.', time: '2026-10-14T18:40' },
  { id: 'cm2', from: 's1', to: 't1', text: 'Thank you! Can I ask a question about useEffect?', time: '2026-10-14T18:52' },
  { id: 'cm3', from: 't1', to: 's1', text: 'Of course, go ahead.', time: '2026-10-15T10:12' },
  { id: 'cm4', from: 's1', to: 't1', text: 'Why does my effect run twice in development mode?', time: '2026-10-15T10:15' },
  { id: 'cm5', from: 't1', to: 's1', text: "That's React StrictMode: in production it runs once. I'll explain it in detail in Thursday's class.", time: '2026-10-15T10:21' },

  // Ani and Narine (Machine Learning)
  { id: 'cm6', from: 't4', to: 's1', text: 'The results of the Terminology quiz are published.', time: '2026-10-13T14:05' },
  { id: 'cm7', from: 't4', to: 's1', text: 'If you have questions about regression, write to me here.', time: '2026-10-13T14:06' },

  // Ani and Lilit (UX/UI Design)
  { id: 'cm8', from: 's1', to: 't2', text: 'I attached the prototype file to the task.', time: '2026-10-10T20:30' },
  { id: 'cm9', from: 't2', to: 's1', text: 'Got it, thank you!', time: '2026-10-10T21:02' },

  // Armen and two of his students
  { id: 'cm10', from: 's2', to: 't1', text: 'Hello! Could I get a few more days for Component Library? I was ill this week.', time: '2026-10-15T09:40' },
  { id: 'cm11', from: 't1', to: 's5', text: 'Elen, please take a second look at the JOIN part of your Query Collection.', time: '2026-10-14T16:00' },
  { id: 'cm12', from: 's5', to: 't1', text: "Thanks, I'll fix it tonight.", time: '2026-10-14T16:20' },
];

/** When each person last opened each chat: `${readerId}:${peerId}` → time. A chat never opened counts as all unread. */
export const seedChatRead = {
  's1:t1': '2026-10-15T10:15',
  's1:t2': '2026-10-10T21:10',
  't1:s1': '2026-10-15T10:16',
  't1:s5': '2026-10-14T16:30',
  't2:s1': '2026-10-10T21:02',
  't4:s1': '2026-10-13T14:06',
  's5:t1': '2026-10-14T16:10',
};
