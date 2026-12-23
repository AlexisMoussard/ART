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
  lead: 'Tentez de gagner cette statue Plénitude en répondant à cette question.',
  question: "Qu'avez-vous appris de la plénitude\u00a0?",

  // Règles : {date} et {instagram} sont remplacés par les deux valeurs ci-dessous
  tirageDate: '[DATE]',
  instagram: '@peinture_alexis',
  rules: 'Tirage au sort le {date}, annoncé en story sur {instagram}.',
  privacy: 'Ces informations servent uniquement au tirage au sort et sont supprimées ensuite.',

  // Écran de fin du jeu, quand le joueur atteint 2500 ans
  endPhrase: "La plénitude s'efface, la réflexion reste",

  // Messages affichés au visiteur
  text: {
    codePlaceholder: 'CODE',
    codeButton: 'Valider',
    codeChecking: 'Vérification…',
    badCode: 'Code inconnu ou déjà utilisé.',
    network: 'Connexion impossible, réessaie dans un instant.',
    instaPlaceholder: 'Pseudo Instagram',
    mailPlaceholder: 'ou e-mail',
    entryHint: 'Un seul des deux suffit.',
    entryButton: 'Participer',
    sending: 'Envoi…',
    missing: 'Renseigne un pseudo Instagram ou un e-mail.',
    format: 'Pseudo Instagram ou e-mail invalide.',
    duplicate: 'Tu es déjà inscrit(e) au tirage.',
    done: "C'est enregistré, bonne chance !"
  }
};
