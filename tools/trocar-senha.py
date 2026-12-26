"""LOGDIS - define uma nova senha para uma conta, sem enviar e-mail.

Usa o Admin SDK (firebase-admin) com a chave de conta de servico guardada
no secret FIREBASE_SERVICE_ACCOUNT do repositorio.

Entradas (variaveis de ambiente):
  ALVO      -> usuario, e-mail ou uid da conta
  NOVA_SENHA-> nova senha (minimo 6 caracteres)
"""
import json
import os
import sys

import firebase_admin
from firebase_admin import auth, credentials


CAMPOS = ("FIREBASE_SERVICE_ACCOUNT", "ALVO", "NOVA_SENHA")
faltando = [c for c in CAMPOS if not os.environ.get(c)]
if faltando:
    print("Faltando: " + ", ".join(faltando))
    sys.exit(1)

chave = json.loads(os.environ["FIREBASE_SERVICE_ACCOUNT"])
firebase_admin.initialize_app(credentials.Certificate(chave))

alvo = os.environ["ALVO"].strip()
nova = os.environ["NOVA_SENHA"]

if len(nova) < 6:
    print("A senha precisa ter pelo menos 6 caracteres.")
    sys.exit(1)

usuario = None

if "@" in alvo:
    try:
        usuario = auth.get_user_by_email(alvo)
    except Exception:
        usuario = None

if usuario is None:
    try:
        usuario = auth.get_user(alvo)
    except Exception:
        usuario = None

if usuario is None:
    alvo_l = alvo.lower()
    try:
        for u in auth.list_users().iterate_all():
            uid = (u.uid or "").lower()
            email = (u.email or "").lower()
            nome = (u.display_name or "").lower()
            local = email.split("@")[0] if email else ""
            if uid == alvo_l or nome == alvo_l or local == alvo_l:
                usuario = u
                break
    except Exception as erro:
        print("Erro ao listar usuarios: %s" % erro)
        sys.exit(1)

if usuario is None:
    print("Nao encontrei nenhuma conta para: " + alvo)
    print("Confira o nome do usuario na aba usuarios do banco (Realtime Database).")
    sys.exit(1)

try:
    auth.update_user(usuario.uid, password=nova)
except Exception as erro:
    print("Nao foi possivel alterar: %s" % erro)
    sys.exit(1)

print("Senha alterada com sucesso.")
print("usuario: %s" % (usuario.email or usuario.display_name or usuario.uid))
print("uid: %s" % usuario.uid)
print("A senha ja vale para o proximo login; nenhum e-mail foi enviado.")
