import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "@/components/primary-button";
import { ScreenContainer } from "@/components/screen-container";
import { brand, font, radius, type } from "@/constants/brand";
import { getWorkoutHistory, type Workout } from "@/lib/workouts-api";

/** "Hoje", "Ontem" ou a data curta, no fuso do celular. */
function quando(iso: string): string {
  const data = new Date(iso);
  const hoje = new Date();
  const dias = Math.round(
    (new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime() -
      new Date(data.getFullYear(), data.getMonth(), data.getDate()).getTime()) /
      86_400_000,
  );
  if (dias === 0) return "Hoje";
  if (dias === 1) return "Ontem";
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
}

function titulo(workout: Workout): string {
  const n = workout.days.length;
  return `Plano de ${n} ${n === 1 ? "dia" : "dias"}`;
}

function letra(dia: string): string {
  return dia.replace(/^Treino\s+/i, "").slice(0, 2);
}

export default function PlansScreen() {
  const router = useRouter();
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  // Recarrega ao voltar para a aba: o plano recém-criado no chat (ou apagado) precisa aparecer aqui
  useFocusEffect(
    useCallback(() => {
      let active = true;
      getWorkoutHistory()
        .then((history) => {
          if (!active) return;
          setWorkouts(history);
          setOffline(false);
        })
        .catch(() => active && setOffline(true))
        .finally(() => active && setLoading(false));
      return () => {
        active = false;
      };
    }, []),
  );

  const [atual, ...anteriores] = workouts;
  const abrir = (id: string) => router.push({ pathname: "/workout-detail", params: { workoutId: id } });

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.h1}>Treinos</Text>

        {offline && (
          <View style={styles.notice}>
            <MaterialIcons name="cloud-off" size={16} color={brand.muted} />
            <Text style={styles.noticeText}>Sem conexão com o servidor. Confira a internet e volte a esta aba.</Text>
          </View>
        )}

        {loading && <Text style={styles.feedback}>Carregando seus planos…</Text>}

        {!loading && !atual && !offline && (
          <View style={styles.vazio}>
            <MaterialIcons name="fitness-center" size={28} color={brand.lime} />
            <Text style={styles.vazioTitulo}>Nenhum plano salvo</Text>
            <Text style={styles.feedback}>Peça um treino ao Coach. Cada plano que ele montar fica guardado aqui.</Text>
          </View>
        )}

        {atual && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${titulo(atual)}`} onPress={() => abrir(atual.id)} style={styles.atual}>
            <View style={styles.atualTopo}>
              <Text style={styles.atualRotulo}>Plano atual</Text>
              <Text style={styles.data}>{quando(atual.created_at)}</Text>
            </View>
            <Text style={styles.atualTitulo}>{titulo(atual)}</Text>
            <View style={styles.dias}>
              {atual.days.map((dia) => (
                <View key={dia.dia} style={styles.dia}>
                  <Text style={styles.diaLetra}>{letra(dia.dia)}</Text>
                  <Text numberOfLines={1} style={styles.diaFoco}>
                    {dia.foco}
                  </Text>
                </View>
              ))}
            </View>
            <View style={styles.abrir}>
              <Text style={styles.abrirTexto}>Abrir plano</Text>
              <MaterialIcons name="chevron-right" size={20} color={brand.lime} />
            </View>
          </Pressable>
        )}

        {anteriores.length > 0 && (
          <View style={styles.bloco}>
            <Text style={styles.secao}>Planos anteriores</Text>
            <View style={styles.lista}>
              {anteriores.map((workout, index) => (
                <Pressable
                  key={workout.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Abrir ${titulo(workout)} de ${quando(workout.created_at)}`}
                  onPress={() => abrir(workout.id)}
                  style={[styles.linha, index > 0 && styles.linhaDivisor]}
                >
                  <View style={styles.linhaTexto}>
                    <Text style={styles.linhaTitulo}>{titulo(workout)}</Text>
                    <Text numberOfLines={1} style={styles.linhaFocos}>
                      {workout.days.map((dia) => dia.foco).join(", ")}
                    </Text>
                  </View>
                  <Text style={styles.data}>{quando(workout.created_at)}</Text>
                  <MaterialIcons name="chevron-right" color={brand.dim} size={20} />
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {!loading && (
          <PrimaryButton
            label={atual ? "Pedir um novo plano" : "Pedir meu primeiro treino"}
            variant={atual ? "secondary" : "primary"}
            onPress={() => router.push("/")}
            icon={<MaterialIcons name="auto-awesome" size={18} color={atual ? brand.cyan : brand.onLime} />}
          />
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 32, paddingTop: 16 },
  h1: { ...type.h1, fontSize: 34, lineHeight: 39 },
  notice: { alignItems: "center", borderColor: brand.border, borderRadius: radius.md, borderWidth: 1, flexDirection: "row", gap: 10, padding: 12 },
  noticeText: { ...type.caption, flex: 1 },
  feedback: { ...type.caption, fontSize: 14, lineHeight: 20 },
  vazio: { alignItems: "flex-start", borderColor: brand.border, borderRadius: radius.lg, borderStyle: "dashed", borderWidth: 1, gap: 8, padding: 20 },
  vazioTitulo: { ...type.h2, fontSize: 19 },
  atual: { backgroundColor: brand.surface, borderColor: brand.lime, borderRadius: radius.lg, borderWidth: 1, gap: 14, padding: 18 },
  atualTopo: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  atualRotulo: { color: brand.lime, fontFamily: font.displayMedium, fontSize: 13 },
  atualTitulo: { ...type.h2, fontSize: 24, lineHeight: 29, marginTop: -6 },
  data: { ...type.caption },
  dias: { gap: 8 },
  dia: { alignItems: "center", flexDirection: "row", gap: 12 },
  diaLetra: { backgroundColor: brand.raised, borderRadius: radius.sm, color: brand.text, fontFamily: font.display, fontSize: 14, overflow: "hidden", paddingVertical: 5, textAlign: "center", width: 32 },
  diaFoco: { color: brand.text, flex: 1, fontSize: 15 },
  abrir: { alignItems: "center", alignSelf: "flex-end", flexDirection: "row" },
  abrirTexto: { color: brand.lime, fontFamily: font.displayMedium, fontSize: 14 },
  bloco: { gap: 10 },
  secao: { ...type.title, color: brand.muted, fontSize: 14 },
  lista: { borderColor: brand.border, borderRadius: radius.md, borderWidth: 1, overflow: "hidden" },
  linha: { alignItems: "center", backgroundColor: brand.surface, flexDirection: "row", gap: 10, minHeight: 64, paddingLeft: 16, paddingRight: 8 },
  linhaDivisor: { borderTopColor: brand.border, borderTopWidth: 1 },
  linhaTexto: { flex: 1, gap: 2 },
  linhaTitulo: { ...type.title, fontSize: 15 },
  linhaFocos: { ...type.caption },
});
