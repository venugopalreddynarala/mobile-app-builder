import { Redirect } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionButton } from "@/components/staff/parts";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useStaff } from "@/lib/staff";
import { signIn } from "@/lib/supabase-auth";

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const { signedIn } = useStaff();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (signedIn) return <Redirect href="/" />;

  async function submit() {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch {
      setError("That email and password don't match. Check them and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }}
      >
        <View className="px-margin">
          <Text className="text-[34px] font-extrabold leading-[40px] text-foreground">SmartQR</Text>
          <Text className="mt-inline text-[17px] text-muted-foreground">Sign in with the account your restaurant set up for you.</Text>
          <View className="mt-group gap-item">
            <Input
              accessibilityLabel="Email"
              placeholder="Email"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="username"
              autoComplete="email"
              returnKeyType="next"
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <Input
              ref={passwordRef}
              accessibilityLabel="Password"
              placeholder="Password"
              secureTextEntry
              textContentType="password"
              autoComplete="current-password"
              returnKeyType="go"
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={() => void submit()}
            />
            {error ? <Text className="text-[15px] text-destructive">{error}</Text> : null}
            <ActionButton label={busy ? "Signing in…" : "Sign in"} disabled={busy} onPress={() => void submit()} />
          </View>
          <Text className="mt-group text-[13px] text-muted-foreground">
            New here? Your owner or manager invites you by email, and you create your account on the SmartQR website.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
