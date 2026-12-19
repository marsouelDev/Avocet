// Vide complètement le formulaire (champs, listes déroulantes, case à cocher)
function viderFormulaire(form) {
  try { form.reset(); } catch (e) { console.error(e); }
  form.querySelectorAll("input:not([type=checkbox]):not([type=radio]), textarea")
    .forEach(function (c) { c.value = ""; });
  form.querySelectorAll("select").forEach(function (s) { s.selectedIndex = 0; });
  form.querySelectorAll("input[type=checkbox], input[type=radio]")
    .forEach(function (c) { c.checked = false; });
}

async function envoyerWhatsApp(e) {
  e.preventDefault();

  const form = document.getElementById("contactForm");
  const submitBtn = document.getElementById("submitBtn");

  // 1. Validation des champs obligatoires
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }

  // 2. PARAMÈTRES : numéro WhatsApp de réception (indicatif pays, sans + ni espaces)
  const numeroWhatsApp = "237696559029";

  // Sur PC : on ouvre l'onglet WhatsApp TOUT DE SUITE (pendant le clic), sinon Chrome le bloque.
  const estMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  const fenetreWA = estMobile ? null : window.open("", "_blank");

  const texteOriginalBtn = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.innerHTML = "<span>Transmission en cours...</span>";

  // 3. Récupération et nettoyage des données
  const nom = document.getElementById("nom").value.trim();
  const entreprise = document.getElementById("entreprise").value.trim();
  const telephone = document.getElementById("telephone").value.trim();
  const email = document.getElementById("email").value.trim();
  const message =
    document.getElementById("message").value.trim() ||
    "Aucune précision complémentaire.";
  const secteurSelect = document.getElementById("secteur");
  const secteur = secteurSelect.options[secteurSelect.selectedIndex].text;
  const besoinSelect = document.getElementById("besoin");
  const besoin = besoinSelect.options[besoinSelect.selectedIndex].text;

  const dateDemande = new Date().toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Douala",
  });

  // 4. Envoi de l'email via NOTRE serveur (qui appelle Brevo avec la clé secrète)
  let emailOk = false;
  try {
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom, entreprise, telephone, email, secteur, besoin, message, dateDemande,
      }),
    });
    emailOk = res.ok;
    if (!res.ok) console.error("Erreur serveur :", await res.text());
  } catch (error) {
    console.error("Erreur lors de l'envoi de l'email :", error);
  }

  // 5. Message WhatsApp
  const texteMessage =
    "*AVOCET QHSE CONSULTING*\n" +
    "_Nouvelle demande de diagnostic_\n" +
    "━━━━━━━━━━━━━━━━━━━━\n\n" +
    "*1. COORDONNÉES CLIENT*\n" +
    "• *Entreprise :* " + entreprise + "\n" +
    "• *Contact :* " + nom + "\n" +
    "• *Téléphone :* " + telephone + "\n" +
    "• *Email :* " + email + "\n\n" +
    "*2. CADRAGE DE LA DEMANDE*\n" +
    "• *Secteur :* " + secteur + "\n" +
    "• *Besoin :* " + besoin + "\n\n" +
    "*3. DESCRIPTION DU PROJET*\n" +
    message + "\n\n" +
    "━━━━━━━━━━━━━━━━━━━━\n" +
    "_Demande transmise le " + dateDemande + "_";

  // 6. URL WhatsApp
  const urlWhatsApp =
    "https://wa.me/" + numeroWhatsApp + "?text=" + encodeURIComponent(texteMessage);

  // 7. Bouton réactivé et formulaire vidé (aucun message affiché)
  submitBtn.disabled = false;
  submitBtn.innerHTML = texteOriginalBtn;
  viderFormulaire(form);

  // 8. Ouverture WhatsApp
  if (estMobile) {
    window.location.href = urlWhatsApp;
  } else if (fenetreWA) {
    fenetreWA.location.href = urlWhatsApp;
  }
}