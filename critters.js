// Other animals. ids are iNaturalist taxon numbers. iNaturalist blurs where protected animals were seen, so those
// get an island count and well-known public places instead of dots.
window.CRITTERS = {
  turtles: { label: 'Turtles', color: '#8be36b', ids: '39657', pages: 1, rule: 'Stay at least 10 feet away, on land and in the water. A turtle asleep on the sand is just resting.',
    plan: { island: 'Oʻahu', title: 'Turtle day on the North Shore', stops: [
      { name: 'Shark’s Cove', lat: 21.65129, lon: -158.06235, when: 'Morning', what: 'Look for whales from shore. Check the whale odds first.' },
      { name: 'Laniākea Beach', lat: 21.61588, lon: -158.09014, when: 'Late morning or afternoon', what: 'Look for turtles on the sand, and for small heads popping up near the rocks.' },
      { name: 'Haleʻiwa Aliʻi Beach', lat: 21.59432, lon: -158.10772, when: 'On the way home', what: 'A second try for turtles.' },
    ], note: 'Winter surf here can be big. Look from the beach, and stay out if it’s rough.' },
    places: [
      { name: 'Laniākea Beach', island: 'Oʻahu', side: 'right', lat: 21.61588, lon: -158.09014, why: 'The state names it as a popular spot for turtles resting on the sand. Watch for traffic when crossing the road.' },
      { name: 'Haleʻiwa Aliʻi Beach', island: 'Oʻahu', side: 'bottom', lat: 21.59432, lon: -158.10772, why: 'Another North Shore spot the state names for resting turtles.' },
      { name: 'Punaluʻu Black Sand Beach', island: 'Big Island', lat: 19.13536, lon: -155.50443, why: 'A black sand beach where turtles have been studied.' },
    ] },
  sea: { label: 'Seals & dolphins', color: '#7cc4ff', ids: '446640,152871', without: '41566', pages: 1, rule: 'Stay at least 50 feet from monk seals. By law, stay at least 50 yards from spinner dolphins, and never swim with them.',
    places: [{ name: 'Kaʻena Point', island: 'Oʻahu', lat: 21.57442, lon: -158.28058, why: 'Monk seals, some with pups, rest on its beaches. You can only get in by foot or mountain bike.' }] },
  birds: { label: 'Birds', color: '#ffd166', ids: '67565,71268,67567,4342,7104,236946,8644', pages: 2, rule: 'Stay on the trail. Some of these birds nest on the ground.',
    places: [
      { name: 'Kaʻena Point', island: 'Oʻahu', lat: 21.57442, lon: -158.28058, why: 'One of the two biggest Laysan albatross colonies in the main islands. You can only get in by foot or mountain bike.' },
      { name: 'Kīlauea Point', island: 'Kauaʻi', lat: 22.2317, lon: -159.402, why: 'The other big albatross colony, plus red-footed boobies and nēnē. Needs a reservation and is open only some days.' },
    ] },
}
