/* =========================================
   HEALTH PLATFORM — DONNÉES DE DÉMONSTRATION
   -----------------------------------------
   Toutes ces données sont FICTIVES.
   Les vraies données viennent maintenant de la base
   (API /api/...). Ce fichier ne sert plus qu'à deux choses :
   - les libellés des villes et spécialités (HP_VILLES, HP_SPECIALITES) ;
   - un mode "sans serveur" : mets HP_DEMO à true pour pouvoir
     ouvrir les pages à la main (sans API) avec ces données fictives.
   En production, laisse HP_DEMO à false.
   ========================================= */

window.HP_DEMO = false;

window.HP_VILLES = {
    "libreville": "Libreville",
    "owendo": "Owendo",
    "akanda": "Akanda",
    "port-gentil": "Port-Gentil",
    "franceville": "Franceville",
    "oyem": "Oyem"
};

window.HP_SPECIALITES = {
    "generaliste": "Médecine générale",
    "pediatre": "Pédiatrie",
    "cardiologue": "Cardiologie",
    "dentiste": "Dentisterie",
    "dermatologue": "Dermatologie",
    "gynecologue": "Gynécologie"
};

/* Médecins fictifs */
window.HP_MEDECINS = [
    { id: "m1", nom: "Dr Exemple A.", specialite: "generaliste", ville: "libreville", lieu: "Cabinet démo – Louis", teleconsultation: true },
    { id: "m2", nom: "Dr Exemple B.", specialite: "pediatre", ville: "libreville", lieu: "Cabinet démo – Glass", teleconsultation: true },
    { id: "m3", nom: "Dr Exemple C.", specialite: "cardiologue", ville: "owendo", lieu: "Cabinet démo – Owendo centre", teleconsultation: false },
    { id: "m4", nom: "Dr Exemple D.", specialite: "dentiste", ville: "port-gentil", lieu: "Cabinet démo – Port-Gentil", teleconsultation: false },
    { id: "m5", nom: "Dr Exemple E.", specialite: "dermatologue", ville: "libreville", lieu: "Cabinet démo – Akébé", teleconsultation: true },
    { id: "m6", nom: "Dr Exemple F.", specialite: "gynecologue", ville: "franceville", lieu: "Cabinet démo – Franceville", teleconsultation: false },
    { id: "m7", nom: "Dr Exemple G.", specialite: "generaliste", ville: "akanda", lieu: "Cabinet démo – Akanda", teleconsultation: true }
];

/* Pharmacies fictives (telephone: null = non renseigné) */
window.HP_PHARMACIES = [
    { id: "p1", nom: "Pharmacie Démo – Louis", ville: "libreville", adresse: "Quartier Louis", telephone: null, garde: false },
    { id: "p2", nom: "Pharmacie Démo – Glass", ville: "libreville", adresse: "Quartier Glass", telephone: null, garde: true },
    { id: "p3", nom: "Pharmacie Démo – Owendo", ville: "owendo", adresse: "Centre d'Owendo", telephone: null, garde: false },
    { id: "p4", nom: "Pharmacie Démo – Akanda", ville: "akanda", adresse: "Akanda", telephone: null, garde: false },
    { id: "p5", nom: "Pharmacie Démo – Port-Gentil", ville: "port-gentil", adresse: "Centre-ville", telephone: null, garde: true },
    { id: "p6", nom: "Pharmacie Démo – Franceville", ville: "franceville", adresse: "Centre-ville", telephone: null, garde: false }
];

/* Médicaments d'usage courant (information générale, sans posologie).
   Statut : "disponible" | "indisponible" | "a_confirmer"
   Un prix n'est affiché que s'il est confirmé (prixConfirme: true). */
window.HP_MEDICAMENTS = [
    { id: "d1", nom: "Paracétamol 500 mg", categorie: "Douleur et fièvre", description: "Antalgique et antipyrétique d'usage courant.", pharmacies: ["p1", "p2", "p3", "p5"] },
    { id: "d2", nom: "Ibuprofène 400 mg", categorie: "Douleur et inflammation", description: "Anti-inflammatoire. Demandez conseil à votre pharmacien avant usage.", pharmacies: ["p1", "p2", "p4"] },
    { id: "d3", nom: "Sels de réhydratation orale", categorie: "Diarrhée et déshydratation", description: "Aide à compenser les pertes en eau et en sels minéraux.", pharmacies: ["p1", "p3", "p5", "p6"] },
    { id: "d4", nom: "Cétirizine 10 mg", categorie: "Allergies", description: "Antihistaminique contre les symptômes d'allergie.", pharmacies: ["p2", "p4", "p6"] },
    { id: "d5", nom: "Antiseptique cutané", categorie: "Soins de la peau", description: "Nettoyage et désinfection des petites plaies.", pharmacies: ["p1", "p2", "p3", "p4", "p5", "p6"] },
    { id: "d6", nom: "Vitamine C 500 mg", categorie: "Compléments", description: "Complément alimentaire.", pharmacies: ["p2", "p5"] }
].map(function (m) {
    /* Pour la démo : disponibilité "à confirmer" partout, aucun prix confirmé. */
    m.stock = m.pharmacies.map(function (pid) {
        return { pharmacieId: pid, statut: "a_confirmer", prix: null, prixConfirme: false };
    });
    return m;
});
