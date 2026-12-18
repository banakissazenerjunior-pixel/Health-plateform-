/* =========================================
   HEALTH PLATFORM — app.js
   Chaque module vérifie que ses éléments existent
   sur la page avant de s'activer (un seul script
   pour tout le site, sans erreur sur les autres pages).
   ========================================= */

(function () {
    "use strict";

    /* ---------- OUTILS ---------- */

    function $(selector, root) {
        return (root || document).querySelector(selector);
    }

    function $all(selector, root) {
        return Array.prototype.slice.call((root || document).querySelectorAll(selector));
    }

    /* Crée un élément en toute sécurité (textContent, jamais innerHTML). */
    function el(tag, options, children) {
        var node = document.createElement(tag);
        options = options || {};
        if (options.class) node.className = options.class;
        if (options.text) node.textContent = options.text;
        if (options.attrs) {
            Object.keys(options.attrs).forEach(function (key) {
                node.setAttribute(key, options.attrs[key]);
            });
        }
        (children || []).forEach(function (child) {
            if (child) node.appendChild(child);
        });
        return node;
    }

    /* Minuscules + sans accents, pour comparer des textes. */
    function normaliser(texte) {
        return String(texte || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim();
    }

    var demoActif = window.HP_DEMO === true;

    /* Petit message temporaire (remplace les alert()). */
    var toastTimer = null;
    function toast(message) {
        var box = $("#toast");
        if (!box) {
            box = el("div", { attrs: { id: "toast", role: "status", "aria-live": "polite" }, class: "toast" });
            document.body.appendChild(box);
        }
        box.textContent = message;
        box.classList.add("visible");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            box.classList.remove("visible");
        }, 3800);
    }

    function demoBadge(texte) {
        return el("p", { class: "demo-badge", text: texte || "Données de démonstration : profils fictifs." });
    }


    /* =========================================
       1. NAVIGATION (toutes les pages)
       ========================================= */

    function initNavigation() {
        var toggle = $("#menuToggle");
        var nav = $("#navigation");
        if (!toggle || !nav) return;

        function fermer() {
            nav.classList.remove("active");
            toggle.setAttribute("aria-expanded", "false");
            toggle.setAttribute("aria-label", "Ouvrir le menu");
            toggle.textContent = "☰";
        }

        toggle.addEventListener("click", function () {
            var ouvert = nav.classList.toggle("active");
            toggle.setAttribute("aria-expanded", String(ouvert));
            toggle.setAttribute("aria-label", ouvert ? "Fermer le menu" : "Ouvrir le menu");
            toggle.textContent = ouvert ? "✕" : "☰";
        });

        $all("a", nav).forEach(function (lien) {
            lien.addEventListener("click", fermer);
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") fermer();
        });

        /* Page courante mise en évidence + lue par les lecteurs d'écran. */
        var page = location.pathname.split("/").pop() || "index.html";
        $all("a", nav).forEach(function (lien) {
            var cible = (lien.getAttribute("href") || "").split("#")[0];
            if (cible === page) lien.setAttribute("aria-current", "page");
        });
    }

    function initAnnee() {
        $all("[data-year]").forEach(function (node) {
            node.textContent = new Date().getFullYear();
        });
    }

    function initReveal() {
        var cartes = $all(".service-card, .step-card");
        if (!("IntersectionObserver" in window)) return;

        var observer = new IntersectionObserver(function (entries, obs) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add("visible");
                    obs.unobserve(entry.target);
                }
            });
        }, { threshold: 0.15 });

        cartes.forEach(function (carte) {
            carte.classList.add("reveal");
            observer.observe(carte);
        });
    }

    /* Liens "#" : message discret au lieu d'une alerte bloquante. */
    function initLiensInactifs() {
        $all('a[href="#"]').forEach(function (lien) {
            lien.addEventListener("click", function (event) {
                event.preventDefault();
                if (lien.id === "forgotPassword") {
                    toast("La récupération du mot de passe sera disponible prochainement.");
                } else {
                    toast("Ce service sera disponible dans une prochaine version.");
                }
            });
        });
    }


    /* =========================================
       2. FORMULAIRES (inscription, connexion)
       ========================================= */

    var EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    function afficherMessage(zone, texte, ok) {
        if (!zone) return;
        zone.textContent = texte;
        zone.classList.toggle("form-message-ok", !!ok);
        zone.classList.toggle("form-message-error", !ok);
    }

    function marquerChamp(champ, invalide) {
        if (!champ) return;
        champ.setAttribute("aria-invalid", invalide ? "true" : "false");
    }

    function telephoneValide(valeur) {
        var chiffres = valeur.replace(/[\s.\-()+]/g, "");
        if (!/^\d+$/.test(chiffres)) return false;
        return chiffres.length >= 8 && chiffres.length <= 12;
    }

    function dateNaissanceValide(valeur) {
        var date = new Date(valeur);
        if (isNaN(date.getTime())) return false;
        var aujourdhui = new Date();
        var limite = new Date();
        limite.setFullYear(aujourdhui.getFullYear() - 120);
        return date <= aujourdhui && date >= limite;
    }

    /* ----- Client API (le serveur sert le site et l'API sur la même adresse) ----- */

    function api(methode, chemin, corps) {
        var options = { method: methode, credentials: "same-origin", headers: {} };
        if (methode !== "GET") {
            options.headers["Content-Type"] = "application/json";
            options.body = JSON.stringify(corps || {});
        }
        return fetch("/api" + chemin, options).then(function (reponse) {
            var json = (reponse.headers.get("content-type") || "").indexOf("application/json") !== -1;
            if (!json) {
                /* Pas de serveur API derrière cette page (ex. fichiers ouverts à la main) */
                throw new Error("Service indisponible.");
            }
            return reponse.json().then(function (donnees) {
                if (!reponse.ok) {
                    var erreur = new Error(donnees.erreur || "Une erreur est survenue.");
                    erreur.status = reponse.status;
                    erreur.champs = donnees.champs || null;
                    throw erreur;
                }
                return donnees;
            });
        });
    }

    /* Une erreur sans "status" = le serveur n'a pas répondu (réseau, API absente). */
    function estIndisponible(erreur) {
        return !erreur.status;
    }

    function messageService(erreur) {
        return estIndisponible(erreur)
            ? "Le service est momentanément indisponible. Réessayez dans quelques instants."
            : erreur.message;
    }

    /* Session : { utilisateur, indisponible }, interrogée une seule fois par page */
    var promesseSession = null;
    function session() {
        if (!promesseSession) {
            promesseSession = api("GET", "/auth/me")
                .then(function (r) { return { utilisateur: r.utilisateur || null, indisponible: false }; })
                .catch(function (e) { return { utilisateur: null, indisponible: estIndisponible(e) }; });
        }
        return promesseSession;
    }

    function pageCourante() {
        var page = location.pathname.split("/").pop() || "index.html";
        return /^[a-z-]+\.html$/.test(page) ? page : "index.html";
    }

    function destinationApresConnexion() {
        var suivant = new URLSearchParams(location.search).get("next") || "";
        return /^[a-z-]+\.html$/.test(suivant) ? suivant : "patient.html";
    }

    /* Menu : "Connexion / Créer un compte" devient "Mon espace / Déconnexion" une fois connecté */
    function initSessionNavigation() {
        var nav = $("#navigation");
        if (!nav) return;
        session().then(function (s) {
            if (!s.utilisateur) return;
            var connexion = $(".btn-login", nav);
            var inscription = $(".btn-primary", nav);
            if (connexion) {
                connexion.textContent = "Mon espace";
                connexion.setAttribute("href", "patient.html");
            }
            if (inscription) {
                inscription.textContent = "Déconnexion";
                inscription.setAttribute("href", "index.html");
                inscription.addEventListener("click", function (event) {
                    event.preventDefault();
                    api("POST", "/auth/logout").catch(function () {}).then(function () {
                        location.href = "index.html";
                    });
                });
            }
        });
    }

    function initInscription() {
        var form = $("#registrationForm");
        if (!form) return;

        form.setAttribute("novalidate", "novalidate");
        var zone = $("#registrationMessage");
        if (zone) {
            zone.setAttribute("role", "alert");
            zone.setAttribute("aria-live", "polite");
        }

        form.addEventListener("submit", function (event) {
            event.preventDefault();

            var champs = {
                nom: $("#nom"),
                prenom: $("#prenom"),
                email: $("#email"),
                telephone: $("#telephone"),
                naissance: $("#dateNaissance"),
                sexe: $("#sexe"),
                password: $("#password"),
                confirm: $("#confirmPassword"),
                conditions: $("#conditions")
            };

            var erreurs = [
                [champs.nom, !champs.nom.value.trim(), "Veuillez saisir votre nom."],
                [champs.prenom, !champs.prenom.value.trim(), "Veuillez saisir votre prénom."],
                [champs.email, !EMAIL_REGEX.test(champs.email.value.trim()), "Veuillez saisir une adresse e-mail valide."],
                [champs.telephone, !telephoneValide(champs.telephone.value), "Veuillez saisir un numéro de téléphone valide (8 à 12 chiffres)."],
                [champs.naissance, !dateNaissanceValide(champs.naissance.value), "Veuillez saisir une date de naissance valide."],
                [champs.sexe, !champs.sexe.value, "Veuillez sélectionner une option pour le sexe."],
                [champs.password, !(champs.password.value.length >= 8 && /[A-Za-z]/.test(champs.password.value) && /\d/.test(champs.password.value)),
                    "Le mot de passe doit contenir au moins 8 caractères, avec au moins une lettre et un chiffre."],
                [champs.confirm, champs.password.value !== champs.confirm.value, "Les deux mots de passe ne correspondent pas."],
                [champs.conditions, !champs.conditions.checked, "Veuillez accepter les conditions d'utilisation."]
            ];

            var premiere = null;
            erreurs.forEach(function (entree) {
                var invalide = entree[1];
                marquerChamp(entree[0], invalide);
                if (invalide && !premiere) premiere = entree;
            });

            if (premiere) {
                afficherMessage(zone, premiere[2], false);
                premiere[0].focus();
                return;
            }

            var bouton = $("button[type=submit]", form);
            if (bouton) bouton.disabled = true;
            afficherMessage(zone, "Création du compte…", true);

            api("POST", "/auth/register", {
                nom: champs.nom.value.trim(),
                prenom: champs.prenom.value.trim(),
                email: champs.email.value.trim(),
                telephone: champs.telephone.value.trim(),
                dateNaissance: champs.naissance.value,
                sexe: champs.sexe.value,
                password: champs.password.value,
                conditions: true
            }).then(function () {
                afficherMessage(zone, "Compte créé. Redirection vers votre espace…", true);
                setTimeout(function () { location.href = "patient.html"; }, 800);
            }).catch(function (erreur) {
                if (bouton) bouton.disabled = false;
                afficherMessage(zone, messageService(erreur), false);
            });
        });
    }

    function initConnexion() {
        var champMdp = $("#loginPassword");
        var bouton = $("#toggleLoginPassword");

        if (champMdp && bouton) {
            bouton.setAttribute("type", "button");
            bouton.addEventListener("click", function () {
                var masque = champMdp.type === "password";
                champMdp.type = masque ? "text" : "password";
                bouton.textContent = masque ? "Masquer" : "Afficher";
                bouton.setAttribute("aria-label", masque ? "Masquer le mot de passe" : "Afficher le mot de passe");
            });
        }

        var form = $("#loginForm");
        if (!form) return;
        form.setAttribute("novalidate", "novalidate");
        var zone = $("#loginMessage");

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            var email = $("#loginEmail");
            var mdp = $("#loginPassword");

            marquerChamp(email, !EMAIL_REGEX.test(email.value.trim()));
            marquerChamp(mdp, !mdp.value);

            if (!email.value.trim() || !mdp.value) {
                afficherMessage(zone, "Veuillez remplir tous les champs.", false);
                (email.value.trim() ? mdp : email).focus();
                return;
            }
            if (!EMAIL_REGEX.test(email.value.trim())) {
                afficherMessage(zone, "Veuillez saisir une adresse e-mail valide.", false);
                email.focus();
                return;
            }

            var envoi = $("button[type=submit]", form);
            if (envoi) envoi.disabled = true;
            afficherMessage(zone, "Connexion…", true);

            api("POST", "/auth/login", { email: email.value.trim(), password: mdp.value })
                .then(function () {
                    location.href = destinationApresConnexion();
                })
                .catch(function (erreur) {
                    if (envoi) envoi.disabled = false;
                    afficherMessage(zone, messageService(erreur), false);
                });
        });
    }


    /* =========================================
       3. ESPACE PATIENT (menu latéral)
       ========================================= */

    function initEspacePatient() {
        var toggle = $("#patientMenuToggle");
        var sidebar = $("#patientSidebar");
        if (!toggle || !sidebar) return;

        function fermer() {
            sidebar.classList.remove("active");
            toggle.setAttribute("aria-expanded", "false");
            toggle.setAttribute("aria-label", "Ouvrir le menu");
            toggle.textContent = "☰";
        }

        toggle.addEventListener("click", function () {
            var ouvert = sidebar.classList.toggle("active");
            toggle.setAttribute("aria-expanded", String(ouvert));
            toggle.setAttribute("aria-label", ouvert ? "Fermer le menu" : "Ouvrir le menu");
            toggle.textContent = ouvert ? "✕" : "☰";
        });

        var liens = $all(".sidebar-link", sidebar);
        liens.forEach(function (lien) {
            lien.addEventListener("click", function (event) {
                liens.forEach(function (autre) { autre.classList.remove("active"); });
                lien.classList.add("active");
                fermer();

                var cible = lien.getAttribute("href");
                var section = cible && cible.charAt(0) === "#" ? $(cible) : null;
                if (section) {
                    event.preventDefault();
                    section.scrollIntoView({ behavior: "smooth", block: "start" });
                    history.replaceState(null, "", cible);
                }
            });
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") fermer();
        });
    }


    /* =========================================
       3b. ESPACE PATIENT : données du compte et rendez-vous
       ========================================= */

    var LIBELLES_RDV = {
        demande: "Demande envoyée",
        confirme: "Confirmé",
        annule: "Annulé",
        termine: "Terminé"
    };

    function deuxChiffres(n) {
        return String(n).padStart(2, "0");
    }

    function afficherRendezVous(liste) {
        var maintenant = Date.now();
        var actifs = liste.filter(function (r) { return r.statut !== "annule"; });
        var aVenir = liste.filter(function (r) {
            return (r.statut === "demande" || r.statut === "confirme") && new Date(r.dateRdv).getTime() > maintenant;
        });
        var termines = liste.filter(function (r) { return r.statut === "termine"; });

        var chiffres = $all(".stat-card h3");
        if (chiffres.length >= 3) {
            chiffres[0].textContent = deuxChiffres(actifs.length);
            chiffres[1].textContent = deuxChiffres(aVenir.length);
            chiffres[2].textContent = deuxChiffres(termines.length);
        }

        var section = $("#appointments");
        if (!section) return;
        var vide = $(".empty-state", section);
        var ancienne = $(".rdv-list", section);
        if (ancienne) ancienne.remove();

        if (liste.length === 0) {
            if (vide) vide.hidden = false;
            return;
        }
        if (vide) vide.hidden = true;

        var conteneur = el("div", { class: "rdv-list" });
        liste.forEach(function (r) {
            var date = new Date(r.dateRdv);
            var peutAnnuler = (r.statut === "demande" || r.statut === "confirme") && date.getTime() > maintenant;
            var bloc = [
                el("strong", { text: date.toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" }) }),
                el("span", { text: r.medecin.nom + " · " + libelleSpecialite(r.medecin.specialite) }),
                el("span", { text: (r.medecin.lieu ? r.medecin.lieu + " · " : "") + libelleVille(r.medecin.ville) }),
                el("span", { class: "rdv-status rdv-" + r.statut, text: LIBELLES_RDV[r.statut] || r.statut })
            ];
            if (peutAnnuler) {
                var bouton = el("button", { class: "btn rdv-cancel", text: "Annuler ce rendez-vous", attrs: { type: "button" } });
                bouton.addEventListener("click", function () {
                    bouton.disabled = true;
                    api("POST", "/appointments/" + encodeURIComponent(r.id) + "/cancel")
                        .then(function () { toast("Rendez-vous annulé."); chargerRendezVous(); })
                        .catch(function (erreur) { bouton.disabled = false; toast(messageService(erreur)); });
                });
                bloc.push(bouton);
            }
            conteneur.appendChild(el("article", { class: "rdv-item" }, bloc));
        });
        section.appendChild(conteneur);
    }

    function chargerRendezVous() {
        api("GET", "/appointments")
            .then(function (r) { afficherRendezVous(r.rendezVous || []); })
            .catch(function (erreur) { toast(messageService(erreur)); });
    }

    function initDonneesPatient() {
        var barre = $("#patientSidebar");
        if (!barre) return;

        var deconnexion = $(".sidebar-logout", barre);
        if (deconnexion) {
            deconnexion.addEventListener("click", function (event) {
                event.preventDefault();
                api("POST", "/auth/logout").catch(function () {}).then(function () {
                    location.href = "connexion.html";
                });
            });
        }

        session().then(function (s) {
            /* Page ouverte sans serveur : on la laisse telle quelle */
            if (s.indisponible) return;
            if (!s.utilisateur) {
                location.replace("connexion.html?next=patient.html");
                return;
            }

            var u = s.utilisateur;
            var initiale = (u.prenom || "?").charAt(0).toUpperCase();
            $all(".profile-avatar, .header-avatar").forEach(function (n) { n.textContent = initiale; });

            var nom = $(".sidebar-profile strong", barre);
            var info = $(".sidebar-profile small", barre);
            if (nom) nom.textContent = u.prenom + " " + u.nom;
            if (info) info.textContent = u.email;

            var titre = $(".dashboard-welcome h1");
            if (titre) titre.textContent = "Bienvenue, " + u.prenom + " !";

            var profil = $(".profile-placeholder");
            if (profil) {
                var h3 = $("h3", profil);
                var p = $("p", profil);
                if (h3) h3.textContent = u.prenom + " " + u.nom;
                if (p) p.textContent = u.email + " · " + u.telephone;
            }

            chargerRendezVous();
        });
    }


    /* =========================================
       4. VALIDATION DES DONNÉES REÇUES
       (conservé de ta version : on n'affiche jamais
       une donnée incomplète ou non confirmée)
       ========================================= */

    function verifierDonneesMedecin(m) {
        return !!m && typeof m === "object" && m.id !== undefined &&
            typeof m.nom === "string" && m.nom.trim() !== "" &&
            typeof m.specialite === "string" && m.specialite.trim() !== "";
    }

    function verifierDonneesPharmacie(p) {
        return !!p && typeof p === "object" && p.id !== undefined &&
            typeof p.nom === "string" && p.nom.trim() !== "";
    }

    function verifierDonneesMedicament(m) {
        return !!m && typeof m === "object" && m.id !== undefined &&
            typeof m.nom === "string" && m.nom.trim() !== "";
    }

    var MESSAGES_STATUT = {
        disponible: "Disponibilité confirmée par la pharmacie.",
        indisponible: "Médicament indisponible.",
        a_confirmer: "Disponibilité à confirmer auprès de la pharmacie."
    };

    var CLASSES_STATUT = {
        disponible: "status-available",
        indisponible: "status-unavailable",
        a_confirmer: "status-pending"
    };

    function statutDisponibilite(statut) {
        var valide = Object.prototype.hasOwnProperty.call(MESSAGES_STATUT, statut);
        var cle = valide ? statut : "a_confirmer";
        return el("span", { class: "medicine-status " + CLASSES_STATUT[cle], text: valide ? MESSAGES_STATUT[cle] : "Statut non vérifié." });
    }

    function texteTarif(prix, confirme) {
        if (confirme !== true || typeof prix !== "number" || !isFinite(prix) || prix < 0) {
            return "Prix à confirmer";
        }
        return prix.toLocaleString("fr-FR") + " FCFA";
    }

    function libelleVille(cle) {
        return (window.HP_VILLES && window.HP_VILLES[cle]) || cle;
    }

    function libelleSpecialite(cle) {
        return (window.HP_SPECIALITES && window.HP_SPECIALITES[cle]) || cle;
    }

    function pharmacieParId(id) {
        return (window.HP_PHARMACIES || []).filter(function (p) { return p.id === id; })[0];
    }

    function initiales(nom) {
        return nom.replace(/^Dr\.?\s*/i, "").trim().charAt(0).toUpperCase() || "?";
    }

    function appelerPharmacie(telephone) {
        if (!telephone) {
            toast("Numéro de téléphone non disponible pour le moment.");
            return;
        }
        window.location.href = "tel:" + telephone;
    }


    /* =========================================
       5. CHARGEMENT DES DONNÉES
       (API ; repli sur data.js seulement si HP_DEMO = true)
       ========================================= */

    function parametres(objet) {
        var morceaux = [];
        Object.keys(objet).forEach(function (cle) {
            if (objet[cle]) morceaux.push(cle + "=" + encodeURIComponent(objet[cle]));
        });
        return morceaux.length ? "?" + morceaux.join("&") : "";
    }

    function afficherEtat(zone, classe, titre, texte) {
        zone.innerHTML = "";
        zone.className = classe;
        zone.appendChild(el("h3", { text: titre }));
        if (texte) zone.appendChild(el("p", { text: texte }));
    }

    function medecinsDemo(specialite, ville) {
        return (window.HP_MEDECINS || []).filter(function (m) {
            return verifierDonneesMedecin(m) &&
                (!specialite || m.specialite === specialite) &&
                (!ville || m.ville === ville);
        });
    }

    function pharmaciesDemo(ville, nom) {
        var recherche = normaliser(nom);
        return (window.HP_PHARMACIES || []).filter(function (p) {
            return verifierDonneesPharmacie(p) &&
                (!ville || p.ville === ville) &&
                (!recherche || normaliser(p.nom).indexOf(recherche) !== -1);
        });
    }

    function chargerMedecins(specialite, ville, limite) {
        return api("GET", "/doctors" + parametres({ specialite: specialite, ville: ville, limit: limite }))
            .then(function (r) {
                return { liste: (r.medecins || []).filter(verifierDonneesMedecin), demo: false };
            })
            .catch(function (erreur) {
                if (estIndisponible(erreur) && demoActif) {
                    return { liste: medecinsDemo(specialite, ville).slice(0, limite || 100), demo: true };
                }
                throw erreur;
            });
    }

    function chargerPharmacies(ville, nom) {
        return api("GET", "/pharmacies" + parametres({ ville: ville, q: nom }))
            .then(function (r) {
                return { liste: (r.pharmacies || []).filter(verifierDonneesPharmacie), demo: false };
            })
            .catch(function (erreur) {
                if (estIndisponible(erreur) && demoActif) {
                    return { liste: pharmaciesDemo(ville, nom), demo: true };
                }
                throw erreur;
            });
    }

    function chargerMedicaments(recherche, ville) {
        return api("GET", "/medicines" + parametres({ q: recherche, ville: ville }))
            .then(function (r) {
                return { liste: (r.medicaments || []).filter(verifierDonneesMedicament), demo: false };
            })
            .catch(function (erreur) {
                if (estIndisponible(erreur) && demoActif) {
                    var cle = normaliser(recherche);
                    return {
                        liste: (window.HP_MEDICAMENTS || []).filter(function (m) {
                            return verifierDonneesMedicament(m) && normaliser(m.nom + " " + m.categorie).indexOf(cle) !== -1;
                        }),
                        demo: true
                    };
                }
                throw erreur;
            });
    }


    /* =========================================
       6. MÉDECINS + PRISE DE RENDEZ-VOUS
       ========================================= */

    function demanderRendezVous(medecin) {
        session().then(function (s) {
            if (s.indisponible) {
                toast("Le service est momentanément indisponible.");
                return;
            }
            if (!s.utilisateur) {
                toast("Connectez-vous pour prendre rendez-vous.");
                setTimeout(function () {
                    location.href = "connexion.html?next=" + encodeURIComponent(pageCourante());
                }, 1200);
                return;
            }
            ouvrirDialogueRdv(medecin);
        });
    }

    function formatDateLocale(date) {
        function pad(n) { return String(n).padStart(2, "0"); }
        return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) +
            "T" + pad(date.getHours()) + ":" + pad(date.getMinutes());
    }

    function ouvrirDialogueRdv(medecin) {
        if (typeof HTMLDialogElement === "undefined") {
            toast("Votre navigateur ne permet pas cette action. Mettez-le à jour.");
            return;
        }

        var champDate = el("input", { attrs: {
            type: "datetime-local", id: "rdvDate", required: "required",
            min: formatDateLocale(new Date(Date.now() + 60 * 60 * 1000))
        } });
        var champMotif = el("textarea", { attrs: {
            id: "rdvMotif", maxlength: "300", rows: "3", placeholder: "Optionnel"
        } });
        var message = el("p", { class: "form-message-error", attrs: { role: "alert" } });
        var annuler = el("button", { class: "btn rdv-cancel", text: "Annuler", attrs: { type: "button" } });
        var envoyer = el("button", { class: "btn btn-primary", text: "Envoyer la demande", attrs: { type: "submit" } });

        var form = el("form", { attrs: { novalidate: "novalidate" } }, [
            el("h2", { text: "Prendre rendez-vous" }),
            el("p", { class: "rdv-doctor", text: medecin.nom + " · " + libelleSpecialite(medecin.specialite) + " · " + libelleVille(medecin.ville) }),
            el("div", { class: "form-group" }, [el("label", { text: "Date et heure souhaitées", attrs: { for: "rdvDate" } }), champDate]),
            el("div", { class: "form-group" }, [
                el("label", { text: "Motif (optionnel)", attrs: { for: "rdvMotif" } }),
                champMotif,
                el("small", { text: "N'indiquez pas d'informations médicales sensibles ici." })
            ]),
            message,
            el("div", { class: "rdv-actions" }, [annuler, envoyer])
        ]);
        var dialogue = el("dialog", { class: "rdv-dialog" }, [form]);

        annuler.addEventListener("click", function () { dialogue.close(); });
        dialogue.addEventListener("close", function () { dialogue.remove(); });

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            message.textContent = "";
            var date = new Date(champDate.value);
            if (!champDate.value || isNaN(date.getTime())) {
                message.textContent = "Choisissez une date et une heure.";
                return;
            }
            if (date.getTime() < Date.now() + 30 * 60 * 1000) {
                message.textContent = "Choisissez un créneau dans le futur.";
                return;
            }
            envoyer.disabled = true;
            api("POST", "/appointments", {
                doctorId: medecin.id,
                dateRdv: date.toISOString(),
                motif: champMotif.value.trim()
            }).then(function () {
                dialogue.close();
                toast("Demande envoyée. Retrouvez-la dans votre espace patient.");
            }).catch(function (erreur) {
                envoyer.disabled = false;
                message.textContent = messageService(erreur);
            });
        });

        document.body.appendChild(dialogue);
        dialogue.showModal();
    }

    function carteMedecin(m, classeCarte) {
        var actions = el("div", { class: "doctor-actions" }, [
            el("button", { text: "Voir le profil", attrs: { type: "button" } }),
            el("button", { text: "Prendre rendez-vous", attrs: { type: "button" } })
        ]);
        var boutons = actions.querySelectorAll("button");
        boutons[0].addEventListener("click", function () { toast("Les profils détaillés seront bientôt disponibles."); });
        boutons[1].addEventListener("click", function () { demanderRendezVous(m); });

        return el("article", { class: classeCarte || "doctor-card" }, [
            el("div", { class: "avatar-initiale", text: initiales(m.nom), attrs: { "aria-hidden": "true" } }),
            el("h3", { text: m.nom }),
            el("p", { text: libelleSpecialite(m.specialite) }),
            el("p", { text: (m.lieu ? m.lieu + " · " : "") + libelleVille(m.ville) }),
            m.teleconsultation ? el("span", { class: "tag-teleconsultation", text: "Téléconsultation possible" }) : null,
            actions
        ]);
    }

    function initMedecins() {
        var form = $("#doctorSearch");
        var zone = $("#doctorsResults");
        if (!form || !zone) return;

        var messageInitial = zone.cloneNode(true);
        var jeton = 0;

        function restaurerMessageInitial() {
            zone.innerHTML = "";
            zone.className = "doctors-empty";
            Array.prototype.slice.call(messageInitial.childNodes).forEach(function (noeud) { zone.appendChild(noeud.cloneNode(true)); });
        }

        function actualiser() {
            var specialite = $("#specialty").value;
            var ville = $("#location").value;
            var numero = ++jeton;
            afficherEtat(zone, "doctors-empty", "Chargement…");

            chargerMedecins(specialite, ville).then(function (r) {
                if (numero !== jeton) return;
                if (r.liste.length === 0) {
                    if (!specialite && !ville) restaurerMessageInitial();
                    else afficherEtat(zone, "doctors-empty", "Aucun médecin trouvé", "Essayez une autre spécialité ou une autre ville.");
                    return;
                }
                zone.innerHTML = "";
                zone.className = "cards-grid";
                if (r.demo) zone.appendChild(demoBadge());
                r.liste.forEach(function (m) { zone.appendChild(carteMedecin(m)); });
            }).catch(function (erreur) {
                if (numero === jeton) afficherEtat(zone, "doctors-empty", "Service indisponible", messageService(erreur));
            });
        }

        form.addEventListener("submit", function (event) { event.preventDefault(); actualiser(); });
        $("#specialty").addEventListener("change", actualiser);
        $("#location").addEventListener("change", actualiser);
        actualiser();
    }


    /* =========================================
       7. PHARMACIES
       ========================================= */

    function cartePharmacie(p) {
        var contenu = [
            el("h3", { text: p.nom }),
            el("p", { text: (p.adresse ? p.adresse + " · " : "") + libelleVille(p.ville) }),
            p.garde ? el("span", { class: "tag-garde", text: "Pharmacie de garde" }) : null
        ];
        var bouton = el("button", {
            class: "btn-contact-pharmacy",
            text: p.telephone ? "Appeler" : "Téléphone non renseigné",
            attrs: { type: "button" }
        });
        if (!p.telephone) bouton.disabled = true;
        bouton.addEventListener("click", function () { appelerPharmacie(p.telephone); });
        contenu.push(el("div", { class: "pharmacy-actions" }, [bouton]));

        return el("article", { class: "pharmacy-card" }, contenu);
    }

    function retarder(fonction, delai) {
        var minuteur = null;
        return function () {
            clearTimeout(minuteur);
            minuteur = setTimeout(fonction, delai);
        };
    }

    /* Page pharmacies.html */
    function initPagePharmacies() {
        var form = $("#pharmacySearch");
        var zone = $("#pharmacyResults");
        if (!form || form.tagName !== "FORM" || !zone) return;

        var messageInitial = zone.cloneNode(true);
        var jeton = 0;

        function actualiser() {
            var ville = $("#pharmacyCity").value;
            var nom = $("#pharmacyName").value.trim();
            var numero = ++jeton;
            afficherEtat(zone, "pharmacy-empty", "Chargement…");

            chargerPharmacies(ville, nom).then(function (r) {
                if (numero !== jeton) return;
                if (r.liste.length === 0) {
                    if (!ville && !nom) {
                        zone.innerHTML = "";
                        zone.className = "pharmacy-empty";
                        Array.prototype.slice.call(messageInitial.childNodes).forEach(function (noeud) { zone.appendChild(noeud.cloneNode(true)); });
                    } else {
                        afficherEtat(zone, "pharmacy-empty", "Aucune pharmacie trouvée", "Essayez une autre ville ou un autre nom.");
                    }
                    return;
                }
                zone.innerHTML = "";
                zone.className = "cards-grid";
                if (r.demo) zone.appendChild(demoBadge("Données de démonstration : pharmacies fictives."));
                r.liste.forEach(function (p) { zone.appendChild(cartePharmacie(p)); });
            }).catch(function (erreur) {
                if (numero === jeton) afficherEtat(zone, "pharmacy-empty", "Service indisponible", messageService(erreur));
            });
        }

        form.addEventListener("submit", function (event) { event.preventDefault(); actualiser(); });
        $("#pharmacyCity").addEventListener("change", actualiser);
        $("#pharmacyName").addEventListener("input", retarder(actualiser, 250));
        actualiser();
    }


    /* =========================================
       8. PAGE "MÉDICAMENTS ET SANTÉ" (etablissements.html)
       ========================================= */

    function carteMedicament(m, villeFiltre) {
        var lignes = (m.stock || []).map(function (s) {
            return { s: s, p: s.pharmacie || pharmacieParId(s.pharmacieId) };
        }).filter(function (ligne) {
            return verifierDonneesPharmacie(ligne.p) && (!villeFiltre || ligne.p.ville === villeFiltre);
        });

        var liste = el("div", { class: "medicine-pharmacies" });
        if (lignes.length === 0) {
            liste.appendChild(el("p", { text: "Aucune pharmacie référencée dans cette ville." }));
        }

        lignes.forEach(function (ligne) {
            var s = ligne.s;
            var p = ligne.p;
            var bContacter = el("button", { class: "btn-contact-pharmacy", text: "Contacter", attrs: { type: "button" } });
            var bStock = el("button", { class: "btn-confirm-stock", text: "Confirmer le stock", attrs: { type: "button" } });
            var bPrix = el("button", { class: "btn-confirm-price", text: "Confirmer le prix", attrs: { type: "button" } });

            bContacter.addEventListener("click", function () { appelerPharmacie(p.telephone); });
            bStock.addEventListener("click", function () { toast("Demande de confirmation du stock : bientôt disponible."); });
            bPrix.addEventListener("click", function () { toast("Demande de confirmation du prix : bientôt disponible."); });

            liste.appendChild(el("div", { class: "pharmacy-information" }, [
                el("p", { text: p.nom + " · " + libelleVille(p.ville) }),
                statutDisponibilite(s.statut),
                el("p", { class: "medicine-price", text: texteTarif(s.prix, s.prixConfirme) }),
                el("div", { class: "pharmacy-actions" }, [bContacter, bStock, bPrix])
            ]));
        });

        return el("article", { class: "medicine-result-card" }, [
            el("h3", { text: m.nom }),
            el("p", { class: "medicine-description", text: m.categorie + " — " + m.description }),
            liste
        ]);
    }

    function initCatalogueMedicaments() {
        var form = $("#medicineSearchForm");
        var zone = $("#medicineResults");
        if (!form || !zone) return;

        var champNom = $("#medicineName");
        var champVille = $("#medicineCity");
        var jeton = 0;

        function message(texte) {
            zone.innerHTML = "";
            zone.appendChild(el("p", { class: "empty-message", text: texte }));
        }

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            var recherche = champNom.value.trim();
            if (recherche.length < 2) {
                message("Saisissez au moins 2 caractères pour lancer la recherche.");
                return;
            }
            var numero = ++jeton;
            message("Recherche en cours…");

            chargerMedicaments(recherche, champVille.value).then(function (r) {
                if (numero !== jeton) return;
                if (r.liste.length === 0) {
                    message("Aucun médicament trouvé pour « " + recherche + " ».");
                    return;
                }
                zone.innerHTML = "";
                if (r.demo) zone.appendChild(demoBadge("Données de démonstration : disponibilités et prix non réels."));
                r.liste.forEach(function (m) { zone.appendChild(carteMedicament(m, champVille.value)); });
            }).catch(function (erreur) {
                if (numero === jeton) message(messageService(erreur));
            });
        });
    }

    function initListePharmaciesEtablissements() {
        var champ = $("#pharmacySearch");
        var grille = $("#pharmacyGrid");
        var vide = $("#pharmacyEmpty");
        if (!champ || champ.tagName === "FORM" || !grille) return;

        var selectVille = $("#pharmacyCity");
        var jeton = 0;

        function actualiser() {
            var numero = ++jeton;
            chargerPharmacies(selectVille ? selectVille.value : "", champ.value.trim()).then(function (r) {
                if (numero !== jeton) return;
                grille.innerHTML = "";
                r.liste.forEach(function (p) { grille.appendChild(cartePharmacie(p)); });
                if (vide) vide.hidden = r.liste.length > 0;
            }).catch(function () {
                if (numero !== jeton) return;
                grille.innerHTML = "";
                if (vide) vide.hidden = false;
            });
        }

        champ.addEventListener("input", retarder(actualiser, 250));
        if (selectVille) selectVille.addEventListener("change", actualiser);
        actualiser();
    }

    function initProfessionnelsEtablissements() {
        var grille = $("#professionalGrid");
        var vide = $("#professionalEmpty");
        if (!grille) return;

        chargerMedecins("", "", 6).then(function (r) {
            r.liste.forEach(function (m) { grille.appendChild(carteMedecin(m, "professional-card")); });
            if (vide) vide.hidden = r.liste.length > 0;
        }).catch(function () {
            if (vide) vide.hidden = false;
        });
    }


    /* =========================================
       9. ASSISTANT SANTÉ (assistant.html)
       -----------------------------------------
       Assistant à règles, sans IA externe : il oriente,
       il ne pose AUCUN diagnostic. Les signes d'urgence
       sont détectés en priorité.
       Pour brancher une vraie IA plus tard, remplace
       uniquement la fonction repondre().
       ========================================= */

    var LIEN_MEDECINS = { label: "Trouver un médecin", href: "medecins.html" };
    var LIEN_PHARMACIES = { label: "Trouver une pharmacie", href: "pharmacies.html" };

    var SIGNES_URGENCE = [
        /douleur.{0,15}(poitrine|thorax)|oppression.{0,10}thorac|poitrine.{0,10}(serre|bloque)/,
        /(difficulte|mal|peine).{0,12}respir|etouff|souffle coupe|(respire|respirer).{0,10}(mal|plus|pas)/,
        /perdu connaissance|perte de connaissance|evanoui|inconscient|convuls|crise d.?epilepsie/,
        /paralys|bouche.{0,10}(travers|tordue)|difficulte.{0,10}parler|(faiblesse|engourdi).{0,25}(bras|jambe|cote|visage)/,
        /hemorragie|saigne.{0,15}(beaucoup|abondam|arrete pas)|(vomi|vomit|crache).{0,10}sang|sang dans.{0,10}selles/,
        /(bebe|nourrisson|nouveau-ne).{0,40}fievre|fievre.{0,40}(bebe|nourrisson|nouveau-ne)/,
        /enceinte.{0,50}(saign|douleur forte|forte douleur)|(saign|forte douleur).{0,50}enceinte/,
        /morsure de serpent|empoisonn|intoxication|brulure (grave|profonde)|avale.{0,15}(produit|poison)/,
        /raideur.{0,10}nuque|nuque raide|confusion|delire/
    ];

    var SIGNES_DETRESSE = /suicid|me tuer|envie de mourir|en finir avec|me faire du mal|plus envie de vivre/;

    var THEMES = [
        {
            test: /fievre|temperature|chaud.{0,10}(corps|partout)|frisson|palud/,
            texte: "Une fièvre peut avoir plusieurs causes. Au Gabon, le paludisme fait partie des possibilités à écarter : un test de dépistage rapide est conseillé, surtout pour un enfant ou une femme enceinte. Buvez régulièrement et reposez-vous. Un pharmacien peut vous conseiller un médicament adapté à l'âge et au poids. Consultez rapidement si la fièvre dure plus de 48 heures ou si d'autres signes apparaissent.",
            liens: [LIEN_MEDECINS, LIEN_PHARMACIES]
        },
        {
            test: /toux|rhume|nez (bouche|qui coule)|eternu|grippe/,
            texte: "Toux et rhume disparaissent souvent en quelques jours. Hydratez-vous, reposez-vous et aérez la pièce. Consultez si la toux dure plus d'une semaine, si vous avez de la fièvre élevée ou si vous respirez difficilement.",
            liens: [LIEN_PHARMACIES, LIEN_MEDECINS]
        },
        {
            test: /mal de tete|migraine|cephalee|maux de tete/,
            texte: "Les maux de tête sont fréquents (fatigue, manque d'eau, stress, fièvre…). Reposez-vous au calme et buvez de l'eau. Consultez rapidement si la douleur est soudaine et très forte, inhabituelle, ou accompagnée de fièvre, vomissements ou troubles de la vision.",
            liens: [LIEN_MEDECINS, LIEN_PHARMACIES]
        },
        {
            test: /diarrhee|vomi|nausee|mal au ventre|douleur.{0,10}(ventre|abdom)|ventre/,
            texte: "En cas de diarrhée ou de vomissements, le plus important est de boire souvent, par petites quantités, pour éviter la déshydratation. Des sels de réhydratation orale existent en pharmacie. Consultez vite pour un enfant, une personne âgée, une femme enceinte, ou si les symptômes durent plus de 24 à 48 heures ou s'il y a du sang.",
            liens: [LIEN_PHARMACIES, LIEN_MEDECINS]
        },
        {
            test: /gorge|angine|avaler/,
            texte: "Un mal de gorge est souvent d'origine virale. Buvez tiède, reposez-vous et évitez de forcer sur la voix. Consultez si la douleur dure plus de 3 jours, s'il y a une forte fièvre ou une difficulté à avaler ou à respirer.",
            liens: [LIEN_MEDECINS]
        },
        {
            test: /dent|gencive|molaire/,
            texte: "Une douleur dentaire mérite l'avis d'un dentiste, même si elle passe. Évitez les aliments très chauds, froids ou sucrés en attendant. Consultez rapidement en cas de gonflement du visage ou de fièvre.",
            liens: [LIEN_MEDECINS]
        },
        {
            test: /peau|bouton|demangeaison|eruption|plaque|allergi|eczema/,
            texte: "Les problèmes de peau ont de nombreuses causes (allergie, infection, irritation…). Évitez de gratter et de mettre des produits non conseillés. Un médecin ou un dermatologue peut identifier la cause. Consultez rapidement si l'éruption s'étend vite, s'accompagne de fièvre ou d'un gonflement du visage.",
            liens: [LIEN_MEDECINS, LIEN_PHARMACIES]
        },
        {
            test: /enceinte|grossesse|regles|menstru|gynec/,
            texte: "Pour tout sujet de grossesse ou de santé gynécologique, un suivi par un professionnel de santé est recommandé. Prenez rendez-vous avec un gynécologue ou une sage-femme, et consultez sans attendre en cas de saignement ou de forte douleur.",
            liens: [LIEN_MEDECINS]
        },
        {
            test: /fatigue|fatigu|epuis|sommeil|stress|angoisse|anxi/,
            texte: "La fatigue peut venir du manque de sommeil, du stress ou d'une cause médicale. Essayez de dormir régulièrement, de manger équilibré et de boire assez d'eau. Si la fatigue dure plusieurs semaines ou s'accompagne d'autres signes, parlez-en à un médecin.",
            liens: [LIEN_MEDECINS]
        },
        {
            test: /pharmacie|medicament|ordonnance/,
            texte: "Vous pouvez chercher une pharmacie par ville, et consulter les médicaments référencés. Pensez à confirmer la disponibilité auprès de la pharmacie avant de vous déplacer.",
            liens: [LIEN_PHARMACIES, { label: "Rechercher un médicament", href: "etablissements.html#medicine-search" }]
        },
        {
            test: /medecin|docteur|rendez-vous|rdv|consultation/,
            texte: "Vous pouvez rechercher un professionnel de santé par spécialité et par ville.",
            liens: [LIEN_MEDECINS]
        },
        {
            test: /^(bonjour|bonsoir|salut|coucou|hello|bjr)\b/,
            texte: "Bonjour ! Décrivez-moi ce que vous ressentez (par exemple « j'ai de la fièvre depuis deux jours »), et je vous donnerai des informations générales et des pistes d'orientation.",
            liens: []
        },
        {
            test: /^(merci|ok merci|d.?accord)/,
            texte: "Avec plaisir. Prenez soin de vous, et n'hésitez pas à consulter un professionnel de santé si les symptômes persistent.",
            liens: []
        }
    ];

    function repondre(message) {
        var texte = normaliser(message);

        if (SIGNES_DETRESSE.test(texte)) {
            return {
                urgence: true,
                texte: "Je suis désolé que vous traversiez ce moment. Vous n'êtes pas seul(e) : parlez-en maintenant à une personne de confiance, ou rendez-vous aux urgences les plus proches. Si vous êtes en danger immédiat, contactez les services d'urgence de votre pays sans attendre.",
                liens: []
            };
        }

        for (var i = 0; i < SIGNES_URGENCE.length; i++) {
            if (SIGNES_URGENCE[i].test(texte)) {
                return {
                    urgence: true,
                    texte: "Ce que vous décrivez peut être un signe d'urgence. Ne restez pas seul(e) : rendez-vous sans attendre aux urgences les plus proches ou contactez les services d'urgence. Cet assistant ne peut pas évaluer une situation grave.",
                    liens: []
                };
            }
        }

        for (var j = 0; j < THEMES.length; j++) {
            if (THEMES[j].test.test(texte)) {
                return { urgence: false, texte: THEMES[j].texte, liens: THEMES[j].liens };
            }
        }

        return {
            urgence: false,
            texte: "Je n'ai pas bien compris. Pouvez-vous décrire vos symptômes avec d'autres mots (par exemple : fièvre, toux, mal de tête, mal au ventre, douleur dentaire…) ? Pour toute situation qui vous inquiète, consultez un professionnel de santé.",
            liens: [LIEN_MEDECINS]
        };
    }

    function initAssistant() {
        var form = $("#chatForm");
        var champ = $("#userMessage");
        var fil = $("#chatMessages");
        if (!form || !champ || !fil) return;

        fil.setAttribute("role", "log");
        fil.setAttribute("aria-live", "polite");

        var enAttente = false;

        function defiler() { fil.scrollTop = fil.scrollHeight; }

        function ajouter(classe, texte, liens, urgence) {
            var bulle = el("div", { class: "message " + classe + (urgence ? " message-urgence" : "") });
            bulle.appendChild(el("span", { text: texte }));
            (liens || []).forEach(function (lien) {
                bulle.appendChild(el("a", { class: "chat-link", text: lien.label + " →", attrs: { href: lien.href } }));
            });
            fil.appendChild(bulle);
            defiler();
            return bulle;
        }

        function envoyer(texte) {
            texte = texte.trim();
            if (!texte || enAttente) return;
            enAttente = true;

            ajouter("user", texte);
            champ.value = "";

            var frappe = ajouter("bot typing", "L'assistant écrit…");
            setTimeout(function () {
                frappe.remove();
                var reponse = repondre(texte);
                ajouter("bot", reponse.texte, reponse.liens, reponse.urgence);
                enAttente = false;
            }, 600);
        }

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            envoyer(champ.value);
        });

        /* Suggestions rapides */
        var suggestions = el("div", { class: "chat-suggestions" });
        ["J'ai de la fièvre", "J'ai mal à la tête", "Diarrhée et vomissements", "Je tousse depuis plusieurs jours"].forEach(function (texte) {
            var bouton = el("button", { class: "chat-chip", text: texte, attrs: { type: "button" } });
            bouton.addEventListener("click", function () { envoyer(texte); });
            suggestions.appendChild(bouton);
        });
        form.parentNode.insertBefore(suggestions, form);
    }


    /* =========================================
       INITIALISATION
       ========================================= */

    document.addEventListener("DOMContentLoaded", function () {
        initNavigation();
        initSessionNavigation();
        initAnnee();
        initReveal();
        initLiensInactifs();
        initInscription();
        initConnexion();
        initEspacePatient();
        initDonneesPatient();
        initMedecins();
        initPagePharmacies();
        initCatalogueMedicaments();
        initListePharmaciesEtablissements();
        initProfessionnelsEtablissements();
        initAssistant();
    });
})();
