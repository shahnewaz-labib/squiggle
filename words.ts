const single = `
apple banana cherry grapes lemon pineapple watermelon carrot potato tomato onion pumpkin mushroom
pizza burger sandwich hotdog taco sushi noodles pancake donut cookie cupcake cake popcorn
cat dog fish bird horse cow pig sheep goat chicken duck rabbit mouse snake frog turtle lion tiger
elephant giraffe zebra monkey bear panda koala kangaroo penguin owl eagle shark whale dolphin octopus
crab snail spider butterfly bee ant ladybug dragon unicorn dinosaur camel crocodile flamingo peacock
house castle tent igloo lighthouse bridge tower pyramid windmill barn church skyscraper
car bus truck bicycle motorcycle train airplane helicopter rocket boat submarine tractor scooter
sun moon star cloud rain snowman rainbow lightning tornado volcano mountain island river beach desert
tree flower cactus leaf forest waterfall cave
chair table bed lamp door window clock mirror sofa bathtub toilet stairs fence ladder
phone laptop television camera radio robot battery lightbulb magnet keyboard headphones microphone
guitar piano drum violin trumpet saxophone
ball kite balloon puzzle dice chess skateboard surfboard swing slide
hat shoe sock glove scarf shirt dress umbrella glasses crown ring necklace backpack wallet
book pencil scissors ruler envelope paintbrush calculator globe map compass
hammer saw screwdriver wrench shovel axe broom bucket key lock chain anchor
toothbrush comb soap towel candle bell trophy medal flag gift
heart skull eye nose mouth ear hand foot tooth brain
king queen pirate ninja wizard astronaut firefighter doctor chef clown ghost vampire zombie mermaid alien
football basketball tennis bowling golf fishing camping swimming skiing boxing
fireplace chimney mailbox doghouse treasure hourglass telescope microscope
snowflake fire smoke bubble shadow spaceship satellite planet comet ufo
sandcastle campfire earthquake parachute rollercoaster carousel
toaster blender kettle fridge oven spoon fork knife plate cup bottle ambulance
`;

const multi = [
  "ice cream", "ferris wheel", "frying pan", "traffic light", "stop sign", "fire truck", "police car",
  "treasure map", "hot air balloon", "paper plane", "fishing rod", "light switch", "palm tree",
];

const singleMore = `
apricot avocado blueberry coconut kiwi mango papaya peach pear plum raspberry strawberry lime grapefruit fig pomegranate melon olive
broccoli cabbage cauliflower celery corn cucumber eggplant garlic lettuce pepper radish spinach peas beans chili ginger peanut almond acorn walnut
bread bagel baguette croissant pretzel waffle muffin pie toast cheese butter egg bacon sausage steak omelette salad soup spaghetti lasagna dumpling
burrito nachos fries ketchup mustard honey jam cereal yogurt milkshake lollipop candy chocolate marshmallow gum  popsicle jelly cheesecake
coffee tea juice lemonade soda smoothie milk water   kebab ramen rice curry
alligator anteater armadillo badger bat beaver bison buffalo bull butterfly caterpillar chameleon cheetah chipmunk cobra coyote crane cricket crow deer
donkey dragonfly eel ferret firefly flamingo fox gazelle gecko gorilla grasshopper hamster hedgehog hippo hummingbird hyena iguana jaguar jellyfish
lizard llama lobster leopard meerkat mole moose mosquito narwhal ostrich otter panther parrot pelican pigeon platypus porcupine puffin raccoon rat
reindeer rhino rooster salamander scorpion seahorse seal shrimp skunk sloth slug sparrow squid squirrel starfish stingray swan tadpole toucan vulture
walrus wasp weasel wolf woodpecker worm yak hen puppy kitten calf lamb goldfish clownfish beetle moth cockroach flea
airplane helicopter rocket boat ship submarine sailboat canoe kayak yacht train tram subway bicycle motorcycle scooter skateboard tractor truck taxi
bulldozer crane forklift limousine van jeep wagon sled snowmobile blimp  unicycle tricycle wheelchair stroller cart caravan glider hovercraft
anchor paddle propeller  tire wheel engine seatbelt
apartment cabin cottage hut mansion palace temple mosque school hospital library museum stadium factory garage warehouse prison jail airport station
farm zoo park playground garden fountain statue monument tunnel dam fence gate wall door window roof stairs ladder elevator escalator balcony attic
basement chimney porch driveway sidewalk street highway road bench lamppost hydrant
mountain volcano island desert jungle forest beach ocean river lake waterfall cave cliff canyon glacier iceberg valley hill swamp pond waves
sun moon star cloud rain rainbow snow lightning thunder tornado hurricane wind fog storm sunrise sunset galaxy meteor eclipse
tree flower rose tulip sunflower daisy lily cactus bush grass leaf seed vine mushroom fern bamboo palm oak pinecone clover lotus orchid hay
chair table bed sofa couch desk shelf bookshelf drawer wardrobe mirror lamp clock pillow blanket carpet curtain vase painting frame
bathtub shower sink toilet faucet bucket broom mop vacuum iron hanger basket  laundry  dishwasher microwave stove pan pot
bowl mug glass teapot jar lid spatula whisk ladle grater  chopsticks straw napkin tray  corkscrew
hammer screwdriver wrench saw drill nail screw axe shovel rake pliers tape scissors glue ruler pencil pen crayon marker eraser paintbrush stapler
paperclip envelope stamp notebook book newspaper magazine calendar map globe compass backpack suitcase wallet purse key lock chain rope magnet
battery lightbulb flashlight candle match lighter plug socket cable
phone telephone computer laptop keyboard mouse monitor television radio camera headphones microphone speaker remote robot printer tablet calculator
watch alarm joystick controller satellite antenna drone
shirt  pants jeans shorts skirt dress sweater jacket coat hoodie scarf gloves mittens hat cap helmet crown tiara mask glasses sunglasses
shoe boot sandal slipper sock tie bowtie belt button zipper pocket pajamas  swimsuit raincoat umbrella apron uniform tuxedo cape wig
ring necklace bracelet earring diamond pearl jewel lipstick perfume comb hairbrush razor toothpaste
guitar piano drum violin trumpet flute saxophone harp cello banjo ukulele harmonica accordion trombone tuba xylophone triangle tambourine maracas bagpipes
soccer baseball volleyball hockey cricket rugby badminton  archery karate wrestling surfing diving skating snowboarding climbing cycling running
jumping dancing yoga gymnastics marathon frisbee kite yoyo puzzle dice cards chess domino marble balloon trophy whistle net goal racket bat glove
 rope  seesaw slide swing trampoline sandbox
doctor nurse dentist teacher farmer police firefighter soldier pilot sailor captain cowboy knight princess prince witch fairy elf giant troll dwarf
mummy werewolf superhero villain detective spy thief judge artist painter singer dancer magician juggler acrobat lifeguard mailman plumber
carpenter mechanic baker butcher waiter scientist inventor explorer archaeologist caveman viking samurai gladiator pharaoh emperor
baby boy girl man woman grandma grandpa family twins bride groom snowman scarecrow
head face hair beard mustache eyebrow eyelash lips tongue cheek chin neck shoulder arm elbow wrist finger thumb nail knee leg ankle toe heel
bone skeleton heartbeat muscle lungs stomach  footprint fingerprint
smile laugh cry sneeze yawn sleep dream kiss hug wave wink shout whisper 
birthday wedding party christmas halloween easter fireworks parade circus carnival concert picnic barbecue holiday vacation graduation
present gift ribbon bow confetti cake candle 
angel devil cupid santa reindeer elf pumpkin  broomstick cauldron potion  wand 
heart star circle square triangle diamond arrow spiral zigzag
castle drawbridge moat dungeon sword shield bow arrow spear catapult cannon armor dragon treasure chest coin gold
pirate parrot hook eyepatch plank ship skull compass telescope
spaceship astronaut alien planet saturn mars rocket asteroid  ufo moonwalk
nest egg web cocoon hive honeycomb feather paw claw tail horn tusk beak shell fin wing antler hoof whisker
 note song    magic ghost shadow mirror 
`;

const multiMore = ["apple pie", "fried egg", "birthday cake", "french fries", "peanut butter", "corn dog", "cotton candy", "fortune cookie", "gummy bear", "chocolate bar", "orange juice", "chicken nugget", "fish bowl", "polar bear", "teddy bear", "sea turtle", "killer whale", "guinea pig", "blue whale", "bald eagle", "black cat", "bumble bee", "sea lion", "hermit crab", "golden retriever", "space station", "solar system", "shooting star", "full moon", "north pole", "rain cloud", "snow globe", "sand dune", "coral reef", "alarm clock", "washing machine", "vacuum cleaner", "rocking chair", "bunk bed", "sleeping bag", "picnic basket", "shopping cart", "credit card", "piggy bank", "post office", "gas station", "fire station", "bus stop", "zebra crossing", "parking lot", "swimming pool", "roller skates", "ice skates", "magic wand", "crystal ball", "flying carpet", "haunted house", "jack in the box", "bow and arrow", "treasure chest", "message in a bottle", "paper boat", "water gun", "jump rope", "tug of war", "hide and seek", "rubber duck", "toilet paper", "tooth fairy", "spider web", "wind turbine", "solar panel", "traffic cone", "fire hydrant", "ice cube", "hot sauce", "bubble gum", "water slide", "merry go round", "ski lift", "time machine", "sea shell", "belly button", "high five", "thumbs up", "computer mouse", "video game", "remote control", "swiss army knife", "baseball bat", "boxing glove", "fishing net", "life jacket", "lawn mower", "garden gnome", "bird house", "dog bone", "cat food", "hamster wheel", "flower pot", "watering can", "hard hat", "grand piano", "electric guitar", "drum kit", "music box", "disco ball", "magic trick", "top hat", "wedding ring", "pearl necklace", "loch ness monster", "abominable snowman", "mad scientist", "secret agent", "hair dryer", "shower cap", "rubber band", "safety pin", "glue stick", "pencil sharpener", "school bus", "report card", "chalk board", "science lab", "dinosaur egg", "volcano eruption", "rain boots", "snow angel"];

// Lowercase, deduplicated; words split off by a typo-guard (2+ letters only).
const singleMore2 = `
asparagus artichoke beet zucchini squash turnip leek kale pickle tofu sprout pistachio hazelnut chestnut raisin  cranberry gooseberry lychee dragonfruit
 brownie pudding custard caramel toffee fudge biscuit cracker oatmeal porridge granola sundae churro crepe macaron meatball drumstick ribs
shrimp oyster clam mussel caviar sardine salmon tuna anchovy barbecue sandwich  wrap pita falafel hummus samosa biryani paratha
aardvark albatross alpaca antelope baboon barracuda bloodhound boar bobcat buzzard canary capybara cardinal catfish centipede chimpanzee chinchilla cod condor
cougar crayfish dachshund dalmatian dingo dodo dormouse duckling earthworm egret elk emu falcon finch gerbil gnu goose gopher grizzly guppy hare hawk
heron hornet husky impala jackal jay kingfisher kiwi koi lemur lynx macaw magpie mammoth manatee mandrill marmot mink mongoose  mule newt
ocelot orangutan orca oyster panda parakeet partridge peacock pheasant piglet piranha poodle possum pug python quail rattlesnake raven robin sardine
sheepdog shrew silkworm  snail snapper spaniel stork sturgeon swordfish tapir tarantula termite terrier tortoise trout tuna turkey viper wallaby
warthog whippet wildcat wolverine wombat yeti 
pterodactyl triceratops stegosaurus velociraptor brontosaurus  fossil
ambulance minivan pickup   spacecraft rowboat raft ferry ocean  speedboat gondola zeppelin  steamroller excavator 
 monorail  rickshaw chariot carriage stagecoach  
aquarium arcade bakery bank barbershop  cafe cathedral cinema circus clinic college courthouse diner farmhouse firehouse gallery greenhouse
gym harbor hotel laboratory lighthouse market observatory office pharmacy pier pizzeria planetarium pool  restaurant shop supermarket theater tollbooth
treehouse university vineyard windmill workshop
archipelago atoll bay beach cove crater delta dune geyser gorge lagoon marsh meadow mesa oasis peak plateau prairie quicksand reef ridge savanna
stalactite summit tundra whirlpool avalanche blizzard drizzle hail mist monsoon puddle sleet tsunami dewdrop icicle frost snowball snowdrift
acorn birch blossom bouquet branch bud  dandelion daffodil evergreen hibiscus ivy lavender maple marigold moss petal pine poppy reed rosebush
sapling sequoia shrub stem thorn trunk twig violet weed willow wreath
armchair bassinet beanbag  bookend cabinet chandelier coatrack crib cupboard cushion doormat dresser footstool hammock headboard highchair lampshade
nightstand ottoman recliner rug stool throne wallpaper
apron baster blender    colander cookbook      funnel juicer kettle
 oven mitt peeler pepper  sieve skillet teacup thermos toaster tongs wok
anvil bolt chisel clamp crowbar  hacksaw hose  mallet nut pickaxe plunger sandpaper scaffold sledgehammer spanner  toolbox trowel vise
wheelbarrow wire workbench
abacus atlas backpack binder bookmark briefcase chalk clipboard crayons diary dictionary easel folder highlighter ink inkwell lunchbox notepad paint
palette postcard protractor quill scroll sharpener stencil sticker textbook typewriter whiteboard
antenna barcode cd circuit floppy   hologram laser megaphone modem projector radar router scanner smartphone smartwatch 
telescope thermometer transistor  vr  webcam
apron ballgown bandana beanie beret bonnet boa cardigan clogs   cufflinks earmuffs  fedora gown handbag headband heels hijab
kilt kimono leggings leotard loafers monocle overalls parka poncho robe sari sneakers sombrero  suspenders tracksuit turban turtleneck vest
banjo bongo castanets clarinet cymbal didgeridoo gong kazoo keytar lute mandolin metronome oboe organ panpipe sitar tabla theremin trombone violin
baton  dart dartboard dodgeball fencing   goalpost hurdle javelin joystick kettlebell lasso medal paddleboard parachute
podium puck  rollerblade saddle scoreboard skateboard skis snorkel stopwatch surfboard  treadmill wetsuit
acrobat ballerina barber bodyguard bus  cashier clown conductor cook dj diver drummer farmer fisherman florist gardener guitarist hairdresser
jockey lumberjack mermaid miner mime monk nanny ninja paramedic photographer pilot pitcher plumber  rapper referee sculptor sheriff surgeon tailor
tourist umpire vet waitress zookeeper
centaur cyclops genie goblin gremlin griffin hydra kraken leprechaun minotaur ogre pegasus phoenix sphinx unicorn vampire wizard yeti zombie
alien astronaut cosmonaut martian robot cyborg android
`;
const multiMore2 = ["banana split", "chicken wing", "candy cane", "gingerbread man", "ice cream cone", "potato chip", "maple syrup", "soft serve", "hot chocolate", "fish and chips", "spaghetti and meatballs", "club sandwich", "cherry on top", "lemon slice", "watermelon slice", "corn on the cob", "red panda", "snow leopard", "praying mantis", "sea urchin", "tree frog", "box jellyfish", "humpback whale", "great white shark", "pet rock", "monster truck", "double decker bus", "pirate ship", "rowing boat", "hot rod", "race car", "fighter jet", "cable car", "steam train", "space shuttle", "eiffel tower", "statue of liberty", "leaning tower", "great wall", "big ben", "taj mahal", "golden gate", "stonehenge", "pyramids of giza", "bowling alley", "movie theater", "ice rink", "amusement park", "water park", "car wash", "drive thru", "food truck", "lemonade stand", "bus station", "rain forest", "thunder storm", "northern lights", "falling leaves", "tidal wave", "snow fort", "ice cave", "hot spring", "mud puddle", "four leaf clover", "venus flytrap", "christmas tree", "palm leaf", "bean sprout", "rose petal", "weeping willow", "bonsai tree", "king size bed", "grandfather clock", "lava lamp", "coat hanger", "door knob", "welcome mat", "can opener", "pizza cutter", "salt shaker", "egg timer", "oven mitt", "cookie jar", "coffee mug", "tea bag", "frying pan", "paper towel", "tape measure", "duct tape", "fish hook", "spirit level", "power drill", "chain saw", "nail gun", "paint roller", "step ladder", "pencil case", "glue gun", "sticky note", "school bag", "graph paper", "colored pencils", "fountain pen", "sketch book", "spelling bee", "game controller", "flash drive", "virtual reality", "walkie talkie", "phone charger", "selfie stick", "satellite dish", "radio tower", "flip flops", "cowboy boots", "baseball cap", "winter hat", "wedding dress", "magic hat", "pirate hat", "party hat", "chef hat", "music stand", "violin bow", "jazz band", "rock star", "karaoke machine", "air guitar", "marching band", "golf cart", "hockey stick", "tennis racket", "soccer ball", "basketball hoop", "diving board", "finish line", "gold medal", "boxing ring", "skate park", "belly flop", "cannonball", "cartwheel", "handstand", "push up", "sit up", "headstand", "victory dance", "group photo", "pillow fight", "snowball fight", "food fight", "water balloon", "paper airplane", "kite flying", "bubble bath", "tooth fairy", "sleep walking", "fairy godmother", "evil queen", "frog prince", "ugly duckling", "big bad wolf", "three little pigs", "magic beans", "glass slipper", "pumpkin carriage", "mad hatter", "headless horseman", "grim reaper", "sea monster", "swamp monster", "dragon egg", "wizard hat", "witch hat", "flying saucer", "alien invasion", "moon landing", "rocket launch", "space suit", "lunar rover", "mission control", "meteor shower", "solar eclipse", "fishing trip", "road trip", "beach ball", "sunburn", "sunscreen", "tan lines", "beach umbrella"];

export const WORDS = [...new Set([...singleMore2.trim().split(/\s+/), ...multiMore2, ...single.trim().split(/\s+/), ...singleMore.trim().split(/\s+/), ...multi, ...multiMore])]
  .map((w) => w.toLowerCase()).filter((w) => w.length >= 3 && /^[a-z ]+$/.test(w));
