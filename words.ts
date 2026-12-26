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
  "treasure map", "hot air balloon", "paper plane", "fishing rod", "light switch", "tea pot", "palm tree",
];

export const WORDS = [...new Set([...single.trim().split(/\s+/), ...multi])];
