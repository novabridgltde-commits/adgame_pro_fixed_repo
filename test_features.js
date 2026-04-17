import { PrismaClient } from "@prisma/client";

// Simulation d'une base de données en mémoire pour le test Manus
const mockData = {
  cities: [
    { id: 1, name: "Tunis", boxes: [1, 2] },
    { id: 2, name: "Sfax", boxes: [3] }
  ],
  boxes: [
    { id: 1, name: "Pédiatre Ali", cityId: 1, ipAddress: "192.168.1.50", isOnline: true, assignedFluxUrl: null },
    { id: 2, name: "Coiffeur Ahmed", cityId: 1, ipAddress: "192.168.1.51", isOnline: false, assignedFluxUrl: null },
    { id: 3, name: "Générale", cityId: 2, ipAddress: "192.168.2.10", isOnline: true, assignedFluxUrl: "http://flux-c.com" }
  ]
};

console.log("=== TEST DES NOUVELLES FONCTIONNALITÉS ADGAME ===");

// 1. Test du groupement par ville
function getBoxesByCity() {
  console.log("\n[ADMIN] Affichage des boxes par ville :");
  mockData.cities.forEach(city => {
    console.log(`📍 Ville : ${city.name}`);
    const cityBoxes = mockData.boxes.filter(b => b.cityId === city.id);
    cityBoxes.forEach(box => {
      console.log(`  - [${box.isOnline ? "EN LIGNE" : "HORS LIGNE"}] ${box.name} (${box.ipAddress})`);
      if (box.assignedFluxUrl) console.log(`    🔗 Flux actuel : ${box.assignedFluxUrl}`);
    });
  });
}

// 2. Test de l'assignation de flux
function assignFluxToBoxes(boxIds, fluxUrl) {
  console.log(`\n[ADMIN] Assignation du flux ${fluxUrl} aux boxes [${boxIds.join(", ")}]...`);
  boxIds.forEach(id => {
    const box = mockData.boxes.find(b => b.id === id);
    if (box) {
      box.assignedFluxUrl = fluxUrl;
      console.log(`  ✅ Box "${box.name}" mise à jour.`);
    }
  });
}

// 3. Test de la connexion d'une box (Heartbeat)
function boxHeartbeat(boxId, name, ip) {
  console.log(`\n[BOX] Connexion de la box "${name}" avec l'IP ${ip}...`);
  const box = mockData.boxes.find(b => b.id === boxId);
  if (box) {
    box.isOnline = true;
    box.ipAddress = ip;
    console.log(`  📡 Heartbeat reçu. Flux à lire : ${box.assignedFluxUrl || "Playlist par défaut"}`);
  }
}

// Scénario de test
getBoxesByCity();
assignFluxToBoxes([1, 2], "http://flux-a-pediatre.com");
boxHeartbeat(1, "Pédiatre Ali", "192.168.1.99");
getBoxesByCity();

console.log("\n=== FIN DU TEST ===");
