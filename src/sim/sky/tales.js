/**
 * The stories of Sky Isles: what friends say to each other as they grow closer, what turns up along the way, who comes to call, and what the
 * raiders are up to this time. Words only; what comes of them is worked out in friends.js, events.js, town.js and raids.js.
 */

/** Pairs who can grow close: a scene at each of three steps ([who, what they say]…), and a trick for two at the last. */
export const FRIENDS = [
  {
    pair: ['osric', 'amity'],
    scenes: [
      ['The good chair', ['osric', 'I’ve put a cushion on it. Two cushions.'], ['amity', 'Osric. Have you been cooking since four this morning?'], ['osric', 'Half past three. The bread needed company.'], ['amity', 'Sit down, dear. I’ll stir.']],
      ['An old scar', ['amity', 'That one’s from a sword. That one’s from a horse. And this?'], ['osric', 'Cheese grater.'], ['amity', 'You poor brave man.'], ['osric', 'It was a big cheese.']],
      ['The ladle', ['osric', 'It was my grandmother’s. She held a bridge with it. Eleven raiders and a goose.'], ['amity', 'And what happened?'], ['osric', 'They stayed for lunch. That’s how you win a thing for good.'], ['amity', 'I know. It’s how you won all of us.']],
    ],
    duet: { name: 'Second Helpings', text: 'He rings, she blesses the soup: everyone’s mended and shielded', say: ['Soup’s on!', 'Mind, it’s hot.'], heal: 0.4, guard: 4 },
  },
  {
    pair: ['gwen', 'pip'],
    scenes: [
      ['Twelve gold', ['gwen', 'My purse is twelve gold lighter.'], ['pip', 'Shocking. There are thieves about.'], ['gwen', 'It’s also got a note in it. “I O U. P.”'], ['pip', 'An HONEST thief, by the sound of him.']],
      ['The tally', ['pip', 'You’ve counted every single one? Since when?'], ['gwen', 'Since I was nine. My brothers said girls couldn’t shoot.'], ['pip', 'What’s the count?'], ['gwen', 'Brothers, nought. Me, four thousand and six.']],
      ['What he keeps', ['gwen', 'You’ve got a box. Everyone’s things are in it. My feather. Osric’s button.'], ['pip', 'I was going to give them back.'], ['gwen', 'Were you?'], ['pip', '…I’ve never had people before. I wanted to be sure I’d remember.']],
    ],
    duet: { name: 'Daylight Robbery', text: 'She has it staring at an arrow while he empties its pockets', say: ['Look at me!', 'Don’t look at me!'], hold: 4, damage: 5, gold: 7, one: true },
  },
  {
    pair: ['merrick', 'rowan'],
    scenes: [
      ['Have we met?', ['merrick', 'Madam, you have the most remarkable eyes. Merrick. Wizard.'], ['rowan', 'You said that the first time.'], ['merrick', 'There was a first time?'], ['rowan', 'Two hundred and six years ago. You set fire to my hat.']],
      ['The hedge', ['rowan', 'I grew this hedge the week you forgot our wedding day.'], ['merrick', 'It’s an extremely large hedge.'], ['rowan', 'Yes.'], ['merrick', '…I’ll fetch the shears, shall I, my love? Did I say that right?']],
      ['The one spell', ['merrick', 'I’ve lost most of them, you know. The spells. The names. Which boot goes where.'], ['rowan', 'I know.'], ['merrick', 'But there’s one I say every night, so as not to lose it. It’s only the one word.'], ['rowan', 'What word, old fool?'], ['merrick', 'Rowan.']],
    ],
    duet: { name: 'The Anniversary', text: 'Her roots, his fireworks', say: ['Hold them still, dear.', 'Aim THAT way.'], hold: 3.5, damage: 3.4 },
  },
  {
    pair: ['bjorn', 'caspian'],
    scenes: [
      ['The fancy bow', ['bjorn', 'Like this?'], ['caspian', 'That is a headbutt.'], ['bjorn', 'It is a POLITE headbutt.'], ['caspian', 'Do you know, I think it’s an improvement.']],
      ['Verse forty', ['caspian', 'I have a small problem with verse forty. It’s about a friend.'], ['bjorn', 'Good! What does he do?'], ['caspian', 'That’s the problem. I didn’t have one. I’d made him up.'], ['bjorn', 'Now you can write a TRUE one. Make me taller.']],
      ['Weddings', ['bjorn', 'I always cry at weddings.'], ['caspian', 'This is a bakery, Bjorn.'], ['bjorn', 'Two cakes. Side by side. FOR EVER.'], ['caspian', '…You’ve set me off now. Give me the handkerchief.']],
    ],
    duet: { name: 'Hero Throw', text: 'Bjorn throws Caspian. It was Caspian’s idea', say: ['UP YOU GO!', 'For Dawnmeeeeeere!'], damage: 9, hold: 2.5, one: true },
  },
  {
    pair: ['vexa', 'nib'],
    scenes: [
      ['Cabin boy', ['nib', 'Captain! I have polished the anchor! And the rope! And the soup!'], ['vexa', 'You polished the soup.'], ['nib', 'It is very shiny.'], ['vexa', 'Carry on, sailor.']],
      ['Knights and pirates', ['nib', 'Can you be a knight if you used to be a baddie?'], ['vexa', 'Who’ve you been talking to?'], ['nib', 'Nobody. I meant me. I threw a rock once.'], ['vexa', 'I stole a lighthouse, Nib. If there’s hope for me, there’s a banquet for you.']],
      ['The hat', ['vexa', 'Here. It’s too small for me anyway.'], ['nib', 'It is your CAPTAIN hat.'], ['vexa', 'First one I ever had. You look ridiculous.'], ['nib', 'I am never, ever, ever taking it off.']],
    ],
    duet: { name: 'Fire at the Captain', text: 'He waves the flag. She aims just past him', say: ['Over here! HERE!', 'Duck, sailor!'], damage: 3.6, guard: 3 },
  },
  {
    pair: ['osric', 'gwen'],
    scenes: [
      ['Porridge', ['osric', 'You’ve not eaten.'], ['gwen', 'I raced it. The porridge lost.'], ['osric', 'That’s an empty bowl from yesterday.'], ['gwen', '…I’m not very good at staying still, Osric.'], ['osric', 'Then I’ll make it in a cup.']],
      ['Home', ['gwen', 'Larkspur’s a village. Was. I say it like a title so people don’t ask.'], ['osric', 'What did it smell of?'], ['gwen', 'Nobody’s ever asked that. …Bread. And wet dog.'], ['osric', 'I can do bread. Pip will have to manage the rest.']],
      ['A bet', ['gwen', 'I bet you I can beat you at something you’re good at.'], ['osric', 'Onions?'], ['gwen', 'Onions. …Why are you letting me win?'], ['osric', 'I’m not. My eyes have gone. It’s the onions. It’s only the onions.']],
    ],
    duet: { name: 'Behind the Pot Lid', text: 'He holds the shield, she shoots over the top of it', say: ['Head down!', 'Yours, not mine!'], damage: 3.2, guard: 4 },
  },
  {
    pair: ['merrick', 'bjorn'],
    scenes: [
      ['The loud one', ['bjorn', 'Wizard! Do the loud one!'], ['merrick', 'My boy, it’s two in the morning.'], ['bjorn', 'Do it QUIETLY.'], ['merrick', '…I’ve waited three hundred years for someone to ask.']],
      ['Winter', ['merrick', 'They say you arm-wrestled the winter.'], ['bjorn', 'It was a draw! It cheated. It has more arms.'], ['merrick', 'And were you lonely, in the ice?'], ['bjorn', 'I sang. It is hard to be lonely when you are so LOUD.']],
      ['Carried', ['merrick', 'I can’t manage the stairs today, I’m afraid.'], ['bjorn', 'Then today we have no stairs.'], ['merrick', 'I say! Put me… oh. Oh, you can see everything from up here.']],
    ],
    duet: { name: 'Stand Back Further', text: 'Bjorn throws whatever Merrick’s just lit', say: ['Is it meant to fizz?', 'THROW IT, dear boy!'], damage: 4.4 },
  },
  {
    pair: ['pip', 'osric'],
    scenes: [
      ['The spoon', ['osric', 'My good spoon’s gone again.'], ['pip', 'I could look for it. For a fee.'], ['osric', 'It’s in your sleeve, lad.'], ['pip', 'Found it!']],
      ['Second supper', ['osric', 'There’s always a bowl left out. Third step, under the cloth.'], ['pip', 'For the cat?'], ['osric', 'We haven’t got a cat.'], ['pip', '…I wondered why the cat liked carrots.']],
      ['The key', ['osric', 'Here. Key to the larder.'], ['pip', 'You do know what I am?'], ['osric', 'Aye. Hungry, mostly.'], ['pip', 'I can pick that lock in four seconds.'], ['osric', 'I know. Now you needn’t.']],
    ],
    duet: { name: 'Something for Later', text: 'One rings the bell, one goes through their coats', say: ['Supper!', 'I’ll take your coats.'], gold: 10, hold: 3 },
  },
  {
    pair: ['amity', 'rowan'],
    scenes: [
      ['Bluebells', ['amity', 'They’re late again.'], ['rowan', 'They’re shy. You looked at them like patients.'], ['amity', 'How should I look at them?'], ['rowan', 'Don’t. Tell them your news.']],
      ['Bad knees', ['rowan', 'It’s going to rain.'], ['amity', 'Your knee?'], ['rowan', 'The sky’s gone black and I’m wet.'], ['amity', 'Ah. Come in, then. I’ve a pot on.']],
      ['Very old friends', ['amity', 'Do you ever mind it? Outliving everybody?'], ['rowan', 'I used to. Then I started planting them something.'], ['amity', 'What will you plant for me?'], ['rowan', 'You’ve had bluebells since the day we met.']],
    ],
    duet: { name: 'Spring Clean', text: 'Sun and rain at once. Everything grows', say: ['A little sun…', '…and a little rain.'], heal: 0.35, hold: 2.5 },
  },
  {
    pair: ['caspian', 'vexa'],
    scenes: [
      ['Sworn enemies', ['caspian', 'Captain Vexa. We meet again.'], ['vexa', 'We had breakfast together.'], ['caspian', 'I was being dramatic.'], ['vexa', 'You were in a dressing gown.']],
      ['A proper duel', ['vexa', 'You let me win.'], ['caspian', 'A knight never— all right. Once.'], ['vexa', 'Do it again and I’ll throw you in the clouds.'], ['caspian', 'Then prepare to lose magnificently, madam.'], ['vexa', 'There he is.']],
      ['The harbour', ['vexa', 'You could go home to Dawnmere. Big gates. Trumpets.'], ['caspian', 'There aren’t any trumpets. There isn’t anybody. I wrote that bit.'], ['vexa', 'There’s a berth on my ship. Nobody blows a trumpet, mind.'], ['caspian', 'I could bring my own.'], ['vexa', 'I was afraid you’d say that.']],
    ],
    duet: { name: 'En Garde', text: 'Back to back, and very pleased with themselves', say: ['Shall we?', 'Try to keep up.'], damage: 3.2, haste: 5 },
  },
  {
    pair: ['nib', 'caspian'],
    scenes: [
      ['Standing well', ['nib', 'Sir Caspian! I am standing like you!'], ['caspian', 'Chin up. Shoulders back. Think of a sunset.'], ['nib', 'I am thinking of a sandwich.'], ['caspian', 'That also works.']],
      ['The rules', ['nib', 'I have read all the knight rules. It says no goblins.'], ['caspian', 'Which page?'], ['nib', 'Page four.'], ['caspian', '*rrrip* What a pity. Mine only goes to three.']],
      ['Arise', ['caspian', 'Kneel. No, the other knee. For porridge carried under fire, for a song sung to a frightened yeti…'], ['nib', 'He was only small.'], ['caspian', '…I dub thee Sir Nib.'], ['nib', '…'], ['caspian', 'Nib? Oh, I say. Come here, old chap. I’ve got you.']],
    ],
    duet: { name: 'The Two Knights', text: 'One of them’s very tall', say: ['For Dawnmere!', 'For SANDWICHES!'], damage: 4, guard: 4, one: true },
  },
];

/**
 * Something on the way that isn't a fight. `ask` is what's there; each option says what's tried, perhaps with a hero it needs (`hero`), and
 * `then` what may come of it: `odds`, `say`, and any of gold, timber, crystal, xp, heal, hurt (shares of health), finds (a keepsake), book,
 * egg, recipe or fight (who turns up).
 */
export const CHOICES = [
  {
    id: 'troll', title: 'The toll bridge', who: 'ogre-front', ask: 'A troll has put a rope across the path and a sign beside it. “TOLE”, says the sign. He looks nervous. You think it may be his first day.',
    options: [
      { text: 'Pay the man. 15 gold', cost: 15, then: [{ odds: 1, say: 'He’s so pleased that he gives you change. It’s more than you paid.', gold: 40 }] },
      { text: 'Correct his spelling', then: [{ odds: 0.6, say: 'He’s very grateful. He’s been worrying about that E all morning. He presses some timber on you for a better sign.', timber: 4 }, { odds: 0.4, say: 'He cries. You feel terrible. His brothers feel you should feel worse.', fight: ['ogre', 'goblin'] }] },
      { text: 'Bjorn hugs him', hero: 'bjorn', then: [{ odds: 1, say: 'It goes on for some time. Afterwards the troll says it’s the nicest toll anyone’s ever paid, and gives Bjorn his lunch box.', heal: 0.5, gold: 25, xp: 20 }] },
      { text: 'Osric shares his sandwiches', hero: 'osric', then: [{ odds: 1, say: 'It turns out that nobody can charge a toll with their mouth full.', gold: 30, xp: 25 }] },
    ],
  },
  {
    id: 'door', title: 'A door with nothing behind it', who: 'chest', ask: 'A door stands in a field, on its own, in a frame. It clears its throat. “What has roots that nobody sees, is taller than trees, and up, up it goes, and yet never…” it says, and then stops. It’s forgotten the rest.',
    options: [
      { text: '“A mountain?”', then: [{ odds: 0.75, say: '“Oh, well done!” says the door, and opens. There’s a cupboard behind it after all.', gold: 45, crystal: 2 }, { odds: 0.25, say: '“That’s the OLD answer,” says the door, and slams.', hurt: 0.1 }] },
      { text: 'Walk round it', then: [{ odds: 1, say: 'There’s a small pile of coins at the back, where other people have been pushing them under.', gold: 28 }] },
      { text: 'Merrick remembers this one', hero: 'merrick', then: [{ odds: 0.7, say: '“I MADE this door,” says Merrick. “Hello, old thing.” They have a good long talk, and it lets him have his books back.', book: 1 }, { odds: 0.3, say: 'He doesn’t remember this one. He is, however, now stuck to it. It takes a while.', xp: 30 }] },
      { text: 'Pip has a look at the lock', hero: 'pip', then: [{ odds: 1, say: '“There’s no lock,” says Pip, putting something in his pocket. There was a lock.', gold: 40, timber: 2 }] },
    ],
  },
  {
    id: 'egg', title: 'Somebody’s egg', who: 'sheep', ask: 'An egg the size of a bucket is sitting in the path. It’s warm. It’s humming.',
    options: [
      { text: 'Take it home and keep it warm', then: [{ odds: 0.75, say: 'It hums louder when you pick it up. You’ll want a Nursery for this.', egg: 1 }, { odds: 0.25, say: 'Its mother’s quite nearby, as it happens.', egg: 1, fight: ['imp', 'imp', 'imp'] }] },
      { text: 'Leave it, and put a blanket over it', then: [{ odds: 1, say: 'As you walk off, something very large and very quiet leaves a heap of shiny things on the path behind you.', crystal: 4, gold: 20 }] },
      { text: 'Rowan has a word with it', hero: 'rowan', then: [{ odds: 1, say: '“She says she’d like to see the sea,” says Rowan. “There isn’t one, but I said we’d look.”', egg: 1, heal: 0.4 }] },
    ],
  },
  {
    id: 'race', title: 'The fastest snail in the sky', who: 'villager-front', ask: 'A man with a very small racetrack will give you good odds on a snail. “That’s Lightning,” he says. “The other one’s also Lightning.”',
    options: [
      { text: '20 gold on Lightning', cost: 20, then: [{ odds: 0.5, say: 'Lightning wins by a whisker! Do snails have whiskers? Lightning does.', gold: 60 }, { odds: 0.5, say: 'Lightning wins. No, the OTHER Lightning.', xp: 15 }] },
      { text: 'Gwen bets she could beat them both', hero: 'gwen', then: [{ odds: 1, say: 'She does. She does a lap of honour. The snails are very sporting about it.', gold: 45, xp: 15 }] },
      { text: 'Tell him they look tired', then: [{ odds: 1, say: 'He sits down. “They are, you know,” he says. “We all are.” He gives you the prize for asking.', finds: 1 }] },
    ],
  },
  {
    id: 'well', title: 'A wishing well', who: 'shrine', ask: 'It’s deep, and it’s dark, and from a long way down comes a small voice saying “Ow.”',
    options: [
      { text: 'Throw in 10 gold and make a wish', cost: 10, then: [{ odds: 0.5, say: '“Ow! …Granted.”', heal: 1, gold: 20 }, { odds: 0.5, say: '“OW. No.”', xp: 20 }] },
      { text: 'Let down a rope', then: [{ odds: 0.7, say: 'Up comes a damp goblin with eleven years of other people’s wishes in his pockets. He’s happy to share.', gold: 70 }, { odds: 0.3, say: 'Up come several damp goblins.', fight: ['goblin', 'goblin', 'goblin'] }] },
      { text: 'Amity sings down to him', hero: 'amity', then: [{ odds: 1, say: 'After a while he sings back. When you go, there’s a little boat of folded paper on the rim, with crystals in it.', crystal: 5, heal: 0.3 }] },
    ],
  },
  {
    id: 'statue', title: 'A very handsome statue', who: 'chest', ask: 'It’s a statue of a hero. The plaque has worn away, but whoever it was, they had a lot of teeth.',
    options: [
      { text: 'Dust it', then: [{ odds: 1, say: 'Under the dust it’s crystal. Not all of it. The teeth.', crystal: 4 }] },
      { text: 'Caspian says it’s him', hero: 'caspian', then: [{ odds: 0.7, say: 'He stands beside it. He does the pose. The likeness is honestly remarkable. Everyone’s quite moved, and fights better for it.', xp: 45 }, { odds: 0.3, say: 'The statue says it isn’t him. An argument follows.', fight: ['suit'] }] },
      { text: 'Look for a secret lever', then: [{ odds: 0.55, say: 'It’s the nose! It’s always the nose.', gold: 55 }, { odds: 0.45, say: 'It wasn’t the nose. The nose has come off. You put it back as best you can and leave quickly.', gold: 5 }] },
    ],
  },
  {
    id: 'band', title: 'The world’s worst band', who: 'goblin-front', ask: 'Three goblins with a drum, a bucket and a cat. They stop when they see you. The cat doesn’t.',
    options: [
      { text: 'Clap', then: [{ odds: 1, say: 'Nobody’s ever clapped. They play for another half an hour. It does get better. You feel oddly rested.', heal: 0.6 }] },
      { text: 'Ask them to stop', then: [{ odds: 0.5, say: 'They offer you money to go away. You take it. Everyone’s satisfied.', gold: 35 }, { odds: 0.5, say: 'They were only getting started.', fight: ['goblin', 'goblin', 'slinger'] }] },
      { text: 'Nib knows the bucket player', hero: 'nib', then: [{ odds: 1, say: 'It’s his cousin! It’s everyone’s cousin. They play the one he likes, and give him some timber for the march home.', timber: 5, xp: 30 }] },
    ],
  },
  {
    id: 'merchant', title: 'A cart with a wheel off', who: 'porter-front', ask: 'A pedlar is sitting beside his cart, staring at a wheel. “Three hundred miles,” he says, “and it comes off on the only bit that’s uphill.”',
    options: [
      { text: 'Mend it. 2 timber', cost2: { timber: 2 }, then: [{ odds: 1, say: 'He insists that you take something from the back. He insists quite hard.', finds: 1, gold: 15 }] },
      { text: 'Push', then: [{ odds: 1, say: 'It’s heavy, and it’s hot, and he sings the whole way. But a deal’s a deal.', gold: 40, hurt: 0.08 }] },
      { text: 'Vexa knows this cart', hero: 'vexa', then: [{ odds: 1, say: '“I robbed this cart,” says Vexa. “Twice.” She looks at her boots. Then she carries it up the hill on her own. He tells everyone about it.', xp: 40, renown: 4 }] },
    ],
  },
  {
    id: 'book', title: 'A book that bites', who: 'chest', ask: 'It’s lying open on a rock. It growls when you lean in. The page you can see is really very interesting.',
    options: [
      { text: 'Read it quickly', then: [{ odds: 0.55, say: 'You got to the end of the chapter before it noticed. It comes home with you, muttering.', book: 1 }, { odds: 0.45, say: 'You got to the end of the sentence.', hurt: 0.15, xp: 25 }] },
      { text: 'Scratch it behind the spine', then: [{ odds: 0.7, say: 'It purrs, and falls open at a pressed flower and somebody’s savings.', gold: 50 }, { odds: 0.3, say: 'It’s ticklish. Its friends come to see what the noise was.', fight: ['book', 'book'] }] },
      { text: 'Close it', then: [{ odds: 1, say: 'Nobody ever closes them, you know. It sighs, and goes to sleep. You’d swear the air got sweeter.', heal: 0.5 }] },
    ],
  },
  {
    id: 'cook', title: 'A cauldron, unattended', who: 'hut', ask: 'It’s bubbling. It smells extraordinary. There’s nobody about, and a spoon.',
    options: [
      { text: 'Just a taste', then: [{ odds: 0.6, say: 'You can hear colours for a while, but in a good way.', heal: 1 }, { odds: 0.4, say: 'It was washing.', hurt: 0.12, xp: 20 }] },
      { text: 'Osric wants the recipe', hero: 'osric', then: [{ odds: 1, say: 'He tastes. He frowns. He adds one thing from his pocket and tastes again. “Got it,” he says.', recipe: 1, gold: 15 }] },
      { text: 'Turn the heat down before it boils over', then: [{ odds: 1, say: 'From behind a tree a voice says “Oh, thank goodness,” and a hand puts something on the rock.', finds: 1 }] },
    ],
  },
];

/** Visitors: what they're called, how they look, and what they say on the way in, buying, and finding the shelf bare. */
export const VISITORS = {
  fisher: { name: 'A lost fisherman', looks: 'villager', hello: ['Is this the harbour?', 'I followed a gull.', 'Any chance of a sit down?'] },
  traveller: { name: 'A traveller', looks: 'porter', hello: ['So THIS is the place!', 'My aunt said to come.', 'Which way’s the pie?'] },
  pedlar: { name: 'A pedlar', looks: 'pedlar', hello: ['Buying, not selling. Today.', 'Nice sign, that.', 'I’ll take three. What are they?'] },
  trader: { name: 'A trader', looks: 'trader', hello: ['I’ll take the lot, if it’s good.', 'We’ve heard about you in the port.', 'Business is up. So are you, I see.'] },
  noble: { name: 'A baroness', looks: 'noble', hello: ['One simply had to see it.', 'Is it always this windy?', 'Wrap it. All of it.'] },
  scholar: { name: 'A scholar', looks: 'scholar', hello: ['Fascinating. FASCINATING.', 'Do you have it in a larger print?', 'I’ve come about the turnips.'] },
  baker: { name: 'A baker', looks: 'baker', hello: ['I brought my own loaf. For comparison.', 'Who does your crusts?', 'Up since three. Lovely morning, three.'] },
  smith: { name: 'A travelling smith', looks: 'smith', hello: ['Hm.', 'Good hinges, those.', 'I’ll just look. …I’ll take it.'] },
  viking: { name: 'A viking on holiday', looks: 'viking', hello: ['I am PAYING this time.', 'Is there a gift shop?', 'My mother collects spoons.'] },
  knight: { name: 'A knight errant', looks: 'knight', hello: ['Which way to the dragon?', 'I’m told there’s cake.', 'Somebody’s already done the dragon, haven’t they.'] },
  // These live on the quiet isles; `meet` is what they say when you first call.
  herbalist: { name: 'Granny Thyme', looks: 'herbalist', hello: ['You look peaky. Eat something.', 'I’ve brought you some lavender. You need it.', 'Is that a cough I hear?'], meet: 'Visitors! I’ll call on YOU next. Have the kettle on.' },
  lad: { name: 'Fennel', looks: 'lad', hello: ['I’m not lost. I’m early.', 'Do you do half portions?', 'The mushrooms say hello.'], meet: 'You’ve got a SHIP? I’m coming to see your shops. I’ve got nearly four coins.' },
  guard: { name: 'Sergeant Bootle', looks: 'guard', hello: ['Evening all. It’s morning? Morning all.', 'Just checking the locks.', 'Nothing to report. I’ll take two.'], meet: 'Papers? No? Good, I’ve run out of ink. I’ll drop by yours on my day off.' },
  engineer: { name: 'Brunna Cogwright', looks: 'engineer', hello: ['Who built this? It’s nearly right.', 'I’ve a spanner for that.', 'Don’t mind the ticking.'], meet: 'It’s not a star. It’s MY LAMP. Went up lovely, came down faster. Got any shops?' },
  lamplighter: { name: 'Wren, who lights the lamps', looks: 'lamplighter', hello: ['I’ll be here till dusk, then I’ll be busy.', 'Your lamps want trimming.', 'It’s a good evening for a morning.'], meet: 'You wished for company, didn’t you? It’s usually that or cake. I’ll visit.' },
  royal: { name: 'The Sky King’s own steward', looks: 'royal', hello: ['His Majesty would like some.', 'His Majesty asks what’s in the pie.', 'His Majesty is hiding in the barge. Don’t look.'] },
};
/** Who sends orders, by how well known you are. */
export const BUYERS = [
  ['Old Tam, who fishes', 'A lady with a goat'],
  ['The ferryman’s wife', 'Pedlar Quill', 'A school for small wizards'],
  ['The harbour master', 'Trader Hobb', 'The Guild of Hatters', 'Doctor Vane'],
  ['Lady Plum', 'Baroness Ottoline', 'Professor Midge', 'The Duke of Nearly'],
  ['The Sky King', 'The Moon’s ambassador', 'Baroness Ottoline’s mother', 'The Queen of the Bees'],
];
export const GOODS = { forge: ['pan', 'pans'], kitchen: ['cake', 'cakes'], curio: ['trinket', 'trinkets'], apothecary: ['bottle', 'bottles'] };

/** The raiders' captains: what each is up to this time, and what they say as they come, lose and win. After the third they turn over a new leaf. */
export const CAPTAINS = {
  grub: {
    name: 'King Grubnose', face: 'king-front', trophy: 'grub',
    plans: [
      { title: 'He wants his isle back', text: 'King Grubnose has got a boat. He’s brought everybody he could find, and some he couldn’t get rid of.', come: 'MINE! That isle was MINE!', lose: 'I wasn’t even TRYING!' },
      { title: 'He’s brought a bigger hat', text: 'He says it was the hat that let him down. The new one has its own hat.', come: 'Behold! THE HAT!', lose: 'My HAT!' },
      { title: 'He’s in disguise', text: 'A very large merchant with a crown under his hood would like to come ashore. He has forty assistants.', come: 'Hello. I am a normal merchant.', lose: 'All right! All RIGHT! …Are you hiring?' },
    ],
    after: 'King Grubnose has opened a stall in your market. He sells hats. They’re surprisingly good, and he’s surprisingly happy.', gift: 'More rent from the Market, and 15 renown',
  },
  corsair: {
    name: 'Captain Vexa', face: 'vexa-front-idle', trophy: 'corsair',
    plans: [
      { title: 'The terror of nine skies', text: 'She’s robbed everyone worth robbing, and you’ve just become worth robbing. Take it as a compliment.', come: 'Nothing personal, darlings.', lose: 'Well. THAT was new.' },
      { title: 'She wants a rematch', text: 'She’s sent a card. It says “Same place? I’ll bring the cannons. V.”', come: 'I’ve been practising!', lose: 'Best of five?' },
      { title: 'She’s run out of excuses', text: 'Her crew say she’s been looking at your lights every night from out past the clouds. She says she’s come for the silver.', come: 'I’m here for the silver. I am.', lose: '…It was never about the silver, was it?' },
    ],
    after: 'Captain Vexa has hung up her flag. She’d like to know whether there’s a bed. She’s bringing her own ship.', joins: 'vexa', gift: 'Captain Vexa joins you',
  },
  thistle: {
    name: 'Mother Thistle', face: 'thistle-front', trophy: 'thistle',
    plans: [
      { title: 'She doesn’t care for the noise', text: 'Mother Thistle lives on the next cloud but two. She’s asked you to keep it down. She’s now asking with ogres.', come: 'Do you know what TIME it is?', lose: 'I’ll be writing a LETTER!' },
      { title: 'It’s about the hedge', text: 'It’s about whose cloud the hedge is on. It’s twelve pages. She’s brought it with her.', come: 'Article SEVEN! The HEDGE!', lose: 'You’ll hear from my solicitor! He’s an ogre!' },
      { title: 'She’s brought a cake', text: 'It might be a peace offering. It’s ticking.', come: 'It’s only a CAKE!', lose: 'Oh, sit down, all of you. I’ll put the kettle on.' },
    ],
    after: 'It turns out that Mother Thistle was lonely. She pops round most days now. She’s taken the Apothecary in hand.', gift: 'Potions cost a third less, and 15 renown',
  },
};
/** After every captain has had their three goes: whoever's left, over and over. */
export const FLEET = { name: 'The Grumbling Fleet', face: 'ogre-front', plans: [{ title: 'They’ve a list of complaints', text: 'Nobody’s in charge of them, which is one of the complaints.', come: 'We want a WORD with you!', lose: 'We’ll be back! It’s a hobby now!' }] };

/** Letters from whoever's out on a long errand: something new to read each time. */
export const LETTERS = {
  osric: ['Dear all. The inn here does a soup. I say soup. I’ve had a word with them, and they’ve given me the kitchen. Back Thursday. Don’t touch the sourdough. O.', 'Dear all. A pirate wept at my dumplings tonight. I wept too. It was a good evening. Has Pip eaten? O.'],
  gwen: ['Forty-four! In ONE day! I’d tell you what they were, but you’d only say they don’t count. G.', 'There’s a hill here you can run down for nine whole minutes. I’ve done it six times. Wish you were here to lose. G.'],
  pip: ['Everything fine. If a man with a big hat comes asking, I’ve never been here, and neither has his hat. P.', 'Found a town with no locks on the doors. Makes you think. Didn’t take a thing. Left them some change. Don’t tell anyone. P.'],
  amity: ['My dears. The people here had never heard of handkerchiefs. I’ve started a class. Do wear your scarves. Amity.', 'My dears. I sat with an old lady all night, and in the morning she was well, and wanted to dance. So we danced. Amity.'],
  merrick: ['To whom it may concern: I am having a marvellous time in, on or near a place. The weather is purple. M.', 'My dear Rowan. I’ve written this on my hand so as not to lose it, and now I can’t post it. All my love, M.'],
  bjorn: ['HELLO. I MADE A FRIEND. HE IS A BOULDER. WE DO NOT AGREE ABOUT EVERYTHING. BJORN.', 'HELLO. I CARRIED A COW TODAY. IT DID NOT NEED TO GO ANYWHERE. IT WAS JUST NICE. BJORN.'],
  rowan: ['The wind has told me what you’ve done to the herb bed. We’ll talk. R.', 'There’s an oak here who remembers me as a girl. She says I’ve hardly changed. Trees are dreadful liars. R.'],
  caspian: ['Enclosed please find verses forty-two to fifty-nine. Kindly read them aloud at supper, with feeling. Yours in glory, C.', 'It’s very quiet here. One forgets how quiet it gets. Nobody’s told me to stop talking for three whole days. I find I miss it. C.'],
  vexa: ['Saw my old crew. They’ve gone into carpets. CARPETS. Sent them your best. V.', 'Lovely moon out here. Told myself I’d just keep sailing, see where it went. Then I thought of breakfast. Home soon. V.'],
  nib: ['Dear every body. I helped a old man over a bridge. He did not want to go over the bridge. I helped him back. Love Sir (nearly) Nib.', 'Dear every body. There was a big shadow and I did not run. It was my own but I did not know that. Love Nib.'],
};

/** Each hero's one treasure, and the small thing they have to do for it: `what` they do, and how often, once they're level 5. */
export const TREASURES = {
  osric: { name: 'Grandmother’s ladle', quest: 'Feed people. His grandmother would want to know he’s eating properly.', what: 'meals', n: 6, found: 'It was in the bottom of the pot. It’s been in the bottom of the pot for thirty years.' },
  gwen: { name: 'Larkspur’s bell', quest: 'Beat 60 foes. She has a number in mind. It’s for someone.', what: 'slain', n: 60, found: 'She rings it, once, for a village that isn’t there any more. Somewhere a long way off, another bell rings back.' },
  pip: { name: 'An honest coin', quest: 'Open 8 chests. He’s looking for something of his own. HIS own.', what: 'chests', n: 8, found: 'It has his name on it. His real one. He won’t say what it is, but he’s smiling.' },
  amity: { name: 'The morning lantern', quest: 'Mend 2,500 health. She isn’t counting. Somebody up there is.', what: 'mended', n: 2500, found: 'She woke up and it was on the windowsill, already lit.' },
  merrick: { name: 'The other sock', quest: 'Win 5 drifting isles. He’s sure he left it on one of them.', what: 'drifts', n: 5, found: 'It’s been two hundred years. It still doesn’t match.' },
  bjorn: { name: 'Mother’s mitten', quest: 'Give 4 presents. She always said the good things come back round.', what: 'presents', n: 4, found: 'It came in the post, with a note. “EAT. LOVE, MAMA.” It’s four pages, and that’s the only bit that isn’t shouting.' },
  rowan: { name: 'The first acorn', quest: 'Hold 40 foes in her roots. The old earth likes to be asked.', what: 'rooted', n: 40, found: 'It’s from before there were oaks. She’s keeping it for the right spot.' },
  caspian: { name: 'The real ballad', quest: 'Beat 4 lords. For research.', what: 'lords', n: 4, found: 'Somebody’s written him one. A true one. It’s only got four verses. He’s read it so often that the paper’s gone soft.' },
  vexa: { name: 'Her first flag', quest: 'Come home from 12 trips. She’s never come home from anything before.', what: 'trips', n: 12, found: 'She’d drawn it when she was seven. The skull’s smiling.' },
  nib: { name: 'A proper sword', quest: 'Stand up to 5 lords or captains. Even if his knees go.', what: 'lords', n: 5, found: 'It’s exactly the right size. Nobody will own up to having made it. Bjorn’s thumb is bandaged.' },
};
