/* =========================================================
   RÉGLAGES DU CONCOURS — modifie ici les textes, la date, la question.
   (le mode de génération des codes et la liste des mots se règlent côté
    Supabase : Table Editor > settings, clés code_mode et code_words)
   ========================================================= */
window.CONCOURS = {
  // Connexion Supabase. La clé « publishable » est publique : elle est faite pour être dans le site.
  // Ne mets JAMAIS ici la clé « secret » / « service_role ».
  supabase: {
    url: 'https://zdppdszrszhbpyxoibqi.supabase.co',
    key: 'sb_publishable_pM7KB-xRkFikEQ1X9uVjNQ_DSAul5jo'
  },

  // Bannière de la page d'accueil
  lead: 'Concours gratuit · tirage au sort',                  // petite ligne au-dessus du titre
  question: 'Tentez de gagner cette figurine',                 // le titre de la bannière
  how: 'Un code se cache quelque part. À vous de le trouver…',   // mystère : ne pas parler du jeu (mettre '' pour enlever la ligne)

  // Fenêtre « Infos pratiques » (bouton en haut à droite de la bande) : un texte par ligne, entre guillemets
  practical: [
    // 'Le tirage a lieu le … en story sur @peinture_alexis.',
  ],

  // Règles : {date} et {instagram} sont remplacés par les deux valeurs ci-dessous
  tirageDate: '[DATE]',
  instagram: '@peinture_alexis',
  rules: 'Tirage au sort le {date}, annoncé en story sur {instagram}.',
  drawText: 'Tirage au sort le {date}, en story sur',    // ligne toujours visible, suivie du compte Instagram
  privacy: 'Ces informations servent uniquement au tirage au sort et sont supprimées ensuite.',

  // Écran de fin du jeu, quand le joueur atteint 2500 ans
  endPhrase: "La plénitude s'efface, la réflexion reste",

  // Messages affichés au visiteur
  text: {
    codePlaceholder: 'VOTRE CODE',
    codeButton: 'Valider',
    codeChecking: 'Vérification…',
    badCode: 'Code inconnu ou déjà utilisé.',
    network: 'Connexion impossible, réessaie dans un instant.',
    instaPlaceholder: 'Pseudo Instagram',
    mailPlaceholder: 'ou e-mail',
    entryHint: 'Pseudo Instagram ou e-mail : un seul des deux suffit.',
    entryButton: 'Participer',
    sending: 'Envoi…',
    missing: 'Renseigne un pseudo Instagram ou un e-mail.',
    format: 'Pseudo Instagram ou e-mail invalide.',
    duplicate: 'Tu es déjà inscrit(e) au tirage.',
    done: "C'est enregistré, bonne chance !"
  }
};
