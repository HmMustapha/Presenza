/** The same limits as the server, checked first so that each message lands beside its field. */
export const validate = {
  name: (v: string) => (v.trim().length < 2 ? 'Entrez votre nom et votre prénom.' : null),
  matricule: (v: string) => (v.trim().length < 3 ? 'Entrez votre matricule, 3 caractères au moins.' : null),
  newPassword: (v: string) => (v.length < 8 ? 'Choisissez au moins 8 caractères.' : null),
};
