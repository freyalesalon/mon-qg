/* Mon QG — configuration Firebase (projet de l’utilisatrice).
   Ce bloc n'est PAS secret : il est fait pour être dans le code d'une page web.
   La protection vient des règles Firestore (chaque compte ne lit et n'écrit que son propre espace) et de la connexion. */
(function (QG) {
  'use strict';
  QG.firebaseConfig = {
    apiKey: 'AIzaSyDs13iyfVZlmfUAipq55Dup3fK56uRs2a4',
    authDomain: 'mon-qg-2c67a.firebaseapp.com',
    projectId: 'mon-qg-2c67a',
    storageBucket: 'mon-qg-2c67a.firebasestorage.app',
    messagingSenderId: '1088709555221',
    appId: '1:1088709555221:web:a317146e35efc9bedc4a1c'
  };
})(window.QG = window.QG || {});
