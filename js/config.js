// =============================================================
//  CONFIGURAÇÃO — mesmo projeto do Firebase do Atelier e da Oficina.
//  O Ponto guarda tudo em usuarios/{uid}/ponto e usuarios/{uid}/ponto_paginas,
//  que as regras já publicadas (match /usuarios/{uid}/{documento=**}) cobrem.
//  Para usar só no aparelho, troque "firebase: {...}" por "firebase: null".
// =============================================================
export const CONFIG = {
  nome: 'Ponto',
  firebase: {
    apiKey: "AIzaSyDj0nsWXY3zG9CrdLOG5VReQj2CKGnInuM",
    authDomain: "atelier-cebcb.firebaseapp.com",
    projectId: "atelier-cebcb",
    storageBucket: "atelier-cebcb.firebasestorage.app",
    messagingSenderId: "324527598482",
    appId: "1:324527598482:web:54751bf28e81f2950a2f4b",
  },
};
