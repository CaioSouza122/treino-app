import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import Constants from "expo-constants";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "@/components/primary-button";
import { ScreenContainer } from "@/components/screen-container";
import { Label, TraceProgress } from "@/components/ui";
import { VoltagemCard } from "@/components/voltagem";
import { brand, font, radius, type } from "@/constants/brand";
import { haptic } from "@/lib/haptics";
import { diasTreinados, getLogs, voltagem, type ProgressLog } from "@/lib/progress";
import { getUsuario, type Usuario } from "@/lib/session";
import { getPerfil, getWorkoutHistory, salvarPerfil, type Nivel, type Perfil } from "@/lib/workouts-api";

// Commit do APK instalado (app.config.ts): ajuda a saber qual versão está no celular
const VERSAO = (Constants.expoConfig?.extra?.build as string | undefined) ?? "dev";

const OBJETIVOS = ["Hipertrofia", "Emagrecimento", "Força", "Condicionamento", "Saúde"];
const NIVEIS: { valor: Nivel; nome: string }[] = [
  { valor: "iniciante", nome: "Iniciante" },
  { valor: "intermediario", nome: "Intermediário" },
  { valor: "avancado", nome: "Avançado" },
];
const TEMPOS = [30, 45, 60, 75, 90];

/** Campos de texto do formulário; números viram texto para o usuário poder apagar e digitar. */
type Formulario = {
  idade: string;
  peso: string;
  altura: string;
  objetivo: string;
  nivel: Nivel | null;
  vezes_por_semana: number | null;
  tempo: number | null;
  preferencias: string;
  limitacoes: string;
};

const VAZIO: Formulario = {
  idade: "",
  peso: "",
  altura: "",
  objetivo: "",
  nivel: null,
  vezes_por_semana: null,
  tempo: null,
  preferencias: "",
  limitacoes: "",
};

function paraFormulario(p: Perfil): Formulario {
  const texto = (n: number | null) => (n == null ? "" : String(n).replace(".", ","));
  return {
    idade: texto(p.idade),
    peso: texto(p.peso),
    altura: texto(p.altura),
    objetivo: p.objetivo ?? "",
    nivel: p.nivel,
    vezes_por_semana: p.vezes_por_semana,
    tempo: p.tempo,
    preferencias: p.preferencias ?? "",
    limitacoes: p.limitacoes ?? "",
  };
}

/** Converte e valida com as mesmas faixas do backend; devolve o perfil ou a mensagem de erro. */
function paraPerfil(f: Formulario): Perfil | string {
  const numero = (texto: string) => (texto.trim() ? Number(texto.trim().replace(",", ".")) : null);
  const idade = numero(f.idade);
  const peso = numero(f.peso);
  const altura = numero(f.altura);
  if (idade != null && !(Number.isInteger(idade) && idade >= 10 && idade <= 100)) return "Idade: use um número entre 10 e 100.";
  if (peso != null && !(peso >= 20 && peso <= 400)) return "Peso: use quilos, entre 20 e 400.";
  if (altura != null && !(altura >= 100 && altura <= 250)) return "Altura: use centímetros, por exemplo 178.";
  return {
    idade,
    peso,
    altura,
    objetivo: f.objetivo.trim() || null,
    nivel: f.nivel,
    vezes_por_semana: f.vezes_por_semana,
    tempo: f.tempo,
    preferencias: f.preferencias.trim() || null,
    limitacoes: f.limitacoes.trim() || null,
  };
}

function preenchidos(f: Formulario): number {
  return Object.values(f).filter((valor) => valor !== null && valor !== "").length;
}

export default function PerfilScreen() {
  const router = useRouter();
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [logs, setLogs] = useState<ProgressLog[]>([]);
  const [planos, setPlanos] = useState<number | null>(null);
  const [form, setForm] = useState<Formulario>(VAZIO);
  const [salvo, setSalvo] = useState<Formulario>(VAZIO);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null);

  // O formulário carrega uma vez: recarregar a cada foco apagaria o que está sendo digitado
  useEffect(() => {
    getPerfil()
      .then((perfil) => {
        const atual = paraFormulario(perfil);
        setForm(atual);
        setSalvo(atual);
      })
      .catch(() => setAviso({ texto: "Não foi possível carregar seu perfil. Confira a internet.", erro: true }))
      .finally(() => setCarregando(false));
  }, []);

  useFocusEffect(
    useCallback(() => {
      getUsuario().then(setUsuario).catch(() => {});
      getLogs().then(setLogs);
      getWorkoutHistory()
        .then((historico) => setPlanos(historico.length))
        .catch(() => {});
    }, []),
  );

  function mudar<K extends keyof Formulario>(campo: K, valor: Formulario[K]) {
    setForm((atual) => ({ ...atual, [campo]: valor }));
    setAviso(null);
  }

  async function salvar() {
    const perfil = paraPerfil(form);
    if (typeof perfil === "string") {
      setAviso({ texto: perfil, erro: true });
      return;
    }
    setSalvando(true);
    try {
      const gravado = paraFormulario(await salvarPerfil(perfil));
      setForm(gravado);
      setSalvo(gravado);
      haptic.success();
      setAviso({ texto: "Perfil salvo. O Coach já usa estes dados nos próximos treinos.", erro: false });
    } catch (cause) {
      setAviso({ texto: cause instanceof Error ? cause.message : "Não foi possível salvar.", erro: true });
    } finally {
      setSalvando(false);
    }
  }

  const alterado = JSON.stringify(form) !== JSON.stringify(salvo);
  const total = Object.keys(VAZIO).length;
  const feitos = preenchidos(form);
  const iniciais =
    usuario?.nome
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((parte) => parte[0]?.toUpperCase())
      .join("") || "?";
  const tempos = form.tempo && !TEMPOS.includes(form.tempo) ? [...TEMPOS, form.tempo].sort((a, b) => a - b) : TEMPOS;

  return (
    <ScreenContainer>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.topo}>
            <View style={styles.avatar}>
              <Text style={styles.avatarTexto}>{iniciais}</Text>
            </View>
            <View style={styles.identidade}>
              <Text style={styles.nome}>{usuario?.nome ?? "—"}</Text>
              <Text style={styles.email}>{usuario?.email ?? ""}</Text>
            </View>
            <Pressable accessibilityLabel="Configurações" onPress={() => router.push("/settings")} style={styles.icone}>
              <MaterialIcons name="settings" size={22} color={brand.text} />
            </Pressable>
          </View>

          <VoltagemCard volts={voltagem(logs)} />

          {/* ── Perfil de treino ─────────────────────────────────── */}
          <View style={styles.cartao}>
            <View style={styles.cabecalho}>
              <Text style={styles.titulo}>Seu perfil de treino</Text>
              <Text style={styles.contador}>
                {feitos} de {total}
              </Text>
            </View>
            <Text style={styles.explicacao}>
              O Coach usa estes dados em toda conversa e só pergunta o que faltar.
            </Text>
            <TraceProgress ratio={feitos / total} />

            {carregando ? (
              <Text style={styles.explicacao}>Carregando…</Text>
            ) : (
              <>
                <Grupo nome="Corpo">
                  <View style={styles.linha}>
                    <CampoNumero rotulo="Idade" unidade="anos" valor={form.idade} onChange={(v) => mudar("idade", v)} inteiro />
                    <CampoNumero rotulo="Peso" unidade="kg" valor={form.peso} onChange={(v) => mudar("peso", v)} />
                    <CampoNumero rotulo="Altura" unidade="cm" valor={form.altura} onChange={(v) => mudar("altura", v)} inteiro />
                  </View>
                </Grupo>

                <Grupo nome="Objetivo principal">
                  <Opcoes
                    opcoes={OBJETIVOS.map((o) => ({ valor: o, nome: o }))}
                    atual={form.objetivo}
                    onEscolher={(o) => mudar("objetivo", o)}
                  />
                  <TextInput
                    accessibilityLabel="Objetivo principal"
                    maxLength={120}
                    value={form.objetivo}
                    onChangeText={(v) => mudar("objetivo", v)}
                    placeholder="Ou escreva com suas palavras"
                    placeholderTextColor={brand.dim}
                    style={styles.input}
                  />
                </Grupo>

                <Grupo nome="Nível de experiência">
                  <Opcoes opcoes={NIVEIS} atual={form.nivel} onEscolher={(n) => mudar("nivel", n)} cheio />
                </Grupo>

                <Grupo nome="Dias de treino por semana">
                  <Opcoes
                    opcoes={[1, 2, 3, 4, 5, 6, 7].map((d) => ({ valor: d, nome: String(d) }))}
                    atual={form.vezes_por_semana}
                    onEscolher={(d) => mudar("vezes_por_semana", d)}
                    cheio
                  />
                </Grupo>

                <Grupo nome="Tempo por treino">
                  <Opcoes
                    opcoes={tempos.map((t) => ({ valor: t, nome: `${t} min` }))}
                    atual={form.tempo}
                    onEscolher={(t) => mudar("tempo", t)}
                  />
                </Grupo>

                <Grupo nome="Preferências">
                  <TextInput
                    accessibilityLabel="Preferências"
                    maxLength={500}
                    multiline
                    value={form.preferencias}
                    onChangeText={(v) => mudar("preferencias", v)}
                    placeholder="Onde treina, equipamentos, exercícios de que gosta"
                    placeholderTextColor={brand.dim}
                    style={[styles.input, styles.inputLongo]}
                  />
                </Grupo>

                <Grupo nome="Lesões ou limitações">
                  <TextInput
                    accessibilityLabel="Lesões ou limitações"
                    maxLength={500}
                    multiline
                    value={form.limitacoes}
                    onChangeText={(v) => mudar("limitacoes", v)}
                    placeholder="Ex.: dor no joelho direito ao agachar"
                    placeholderTextColor={brand.dim}
                    style={[styles.input, styles.inputLongo]}
                  />
                </Grupo>

                {aviso && (
                  <Text accessibilityLiveRegion="polite" style={[styles.aviso, aviso.erro && styles.avisoErro]}>
                    {aviso.texto}
                  </Text>
                )}
                <PrimaryButton
                  label={salvando ? "Salvando…" : alterado ? "Salvar perfil" : "Perfil salvo"}
                  onPress={salvar}
                  disabled={salvando || !alterado}
                />
              </>
            )}
          </View>

          <View>
            <Label>Seus números</Label>
            <View style={styles.numeros}>
              <Numero valor={planos == null ? "—" : String(planos)} rotulo="Planos salvos" />
              <Numero valor={String(diasTreinados(logs))} rotulo="Dias treinados" />
              <Numero valor={String(logs.length)} rotulo="Exercícios feitos" />
            </View>
          </View>

          <Text style={styles.versao}>Versão do app: {VERSAO}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

function Grupo({ nome, children }: { nome: string; children: React.ReactNode }) {
  return (
    <View style={styles.grupo}>
      <Text style={styles.grupoNome}>{nome}</Text>
      {children}
    </View>
  );
}

function CampoNumero({
  rotulo,
  unidade,
  valor,
  onChange,
  inteiro = false,
}: {
  rotulo: string;
  unidade: string;
  valor: string;
  onChange: (valor: string) => void;
  inteiro?: boolean;
}) {
  return (
    <View style={styles.campo}>
      <Text style={styles.campoRotulo}>{rotulo}</Text>
      <View style={styles.campoCaixa}>
        <TextInput
          accessibilityLabel={`${rotulo} em ${unidade}`}
          keyboardType={inteiro ? "number-pad" : "decimal-pad"}
          maxLength={5}
          value={valor}
          onChangeText={onChange}
          placeholder="—"
          placeholderTextColor={brand.dim}
          style={styles.campoInput}
        />
        <Text style={styles.campoUnidade}>{unidade}</Text>
      </View>
    </View>
  );
}

function Opcoes<T extends string | number>({
  opcoes,
  atual,
  onEscolher,
  cheio = false,
}: {
  opcoes: { valor: T; nome: string }[];
  atual: T | null | "";
  onEscolher: (valor: T) => void;
  /** Ocupa a linha inteira, em partes iguais (escolha única de poucos itens). */
  cheio?: boolean;
}) {
  return (
    <View style={styles.opcoes}>
      {opcoes.map((opcao) => {
        const ativo = opcao.valor === atual;
        return (
          <Pressable
            key={String(opcao.valor)}
            accessibilityRole="radio"
            accessibilityState={{ selected: ativo }}
            onPress={() => {
              haptic.light();
              onEscolher(opcao.valor);
            }}
            style={[styles.opcao, cheio && styles.opcaoCheia, ativo && styles.opcaoAtiva]}
          >
            <Text style={[styles.opcaoTexto, ativo && styles.opcaoTextoAtivo]}>{opcao.nome}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Numero({ valor, rotulo }: { valor: string; rotulo: string }) {
  return (
    <View style={styles.numero}>
      <Text style={styles.numeroValor}>{valor}</Text>
      <Text style={styles.numeroRotulo}>{rotulo}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { gap: 20, paddingBottom: 32, paddingTop: 20 },
  topo: { alignItems: "center", flexDirection: "row", gap: 16 },
  avatar: { alignItems: "center", backgroundColor: brand.cyanSoft, borderColor: brand.cyan, borderRadius: 999, borderWidth: 1.5, height: 64, justifyContent: "center", width: 64 },
  avatarTexto: { color: brand.cyan, fontFamily: font.display, fontSize: 24 },
  identidade: { flex: 1, gap: 2 },
  nome: { ...type.h2 },
  email: { ...type.caption },
  icone: { alignItems: "center", height: 44, justifyContent: "center", width: 44 },
  cartao: { backgroundColor: brand.surface, borderColor: brand.borderStrong, borderRadius: radius.lg, borderWidth: 1, gap: 12, padding: 18 },
  cabecalho: { alignItems: "baseline", flexDirection: "row", justifyContent: "space-between" },
  titulo: { ...type.title, fontSize: 18 },
  contador: { color: brand.lime, fontFamily: font.displayMedium, fontSize: 13 },
  explicacao: { ...type.caption, marginTop: -4 },
  grupo: { gap: 8, marginTop: 6 },
  grupoNome: { color: brand.text, fontFamily: font.displayMedium, fontSize: 14 },
  linha: { flexDirection: "row", gap: 8 },
  campo: { flex: 1, gap: 4 },
  campoRotulo: { ...type.caption, fontSize: 12 },
  campoCaixa: { alignItems: "center", backgroundColor: brand.background, borderColor: brand.borderStrong, borderRadius: radius.md, borderWidth: 1, flexDirection: "row", paddingRight: 10 },
  // minWidth 0: na web o campo tem largura mínima própria e vazava por cima da caixa ao lado
  campoInput: { color: brand.text, flex: 1, fontFamily: font.displayMedium, fontSize: 17, height: 48, minWidth: 0, paddingHorizontal: 12 },
  campoUnidade: { ...type.caption, fontSize: 12 },
  input: { backgroundColor: brand.background, borderColor: brand.borderStrong, borderRadius: radius.md, borderWidth: 1, color: brand.text, fontSize: 15, minHeight: 48, paddingHorizontal: 14, paddingVertical: 12 },
  inputLongo: { minHeight: 84, textAlignVertical: "top" },
  opcoes: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  opcao: { alignItems: "center", borderColor: brand.borderStrong, borderRadius: radius.sm, borderWidth: 1, minHeight: 40, justifyContent: "center", paddingHorizontal: 14 },
  opcaoCheia: { flex: 1, paddingHorizontal: 4 },
  opcaoAtiva: { backgroundColor: brand.limeSoft, borderColor: brand.lime },
  opcaoTexto: { color: brand.text, fontFamily: font.displayMedium, fontSize: 13.5 },
  opcaoTextoAtivo: { color: brand.lime },
  aviso: { color: brand.lime, fontSize: 13.5, lineHeight: 19 },
  avisoErro: { color: brand.danger },
  numeros: { flexDirection: "row", gap: 8, marginTop: 10 },
  numero: { backgroundColor: brand.surface, borderColor: brand.border, borderRadius: radius.md, borderWidth: 1, flex: 1, gap: 4, padding: 12 },
  numeroValor: { color: brand.text, fontFamily: font.display, fontSize: 22 },
  numeroRotulo: { ...type.label, fontSize: 9 },
  versao: { ...type.caption, fontSize: 11, textAlign: "center" },
});
