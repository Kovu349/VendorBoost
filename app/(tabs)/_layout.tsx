import { colors } from "@/lib/theme";
import { Feather } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,

        tabBarStyle: {
          height: 70,
          paddingBottom: 10,
          paddingTop: 5,
        },

        tabBarLabelStyle: {
          fontSize: 12,
          marginBottom: 5,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => (
            <Feather
              name="home"
              size={24}
              color={
                typeof color === "number" ? "forestgreen" : color ?? "forestgreen"
              }
            />
          ),
        }}
      />

      <Tabs.Screen
        name="products"
        options={{
          title: "Products",
          tabBarIcon: ({ color }) => (
            <Feather
              name="package"
              size={24}
              color={
                typeof color === "number" ? "forestgreen" : color ?? "forestgreen"
              }
            />
          ),
        }}
      />

      <Tabs.Screen
        name="orders"
        options={{
          title: "Orders",
          tabBarIcon: ({ color }) => (
            <Feather
              name="shopping-cart"
              size={24}
              color={
                typeof color === "number" ? "forestgreen" : color ?? "forestgreen"
              }
            />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => (
            <Feather
              name="user"
              size={24}
              color={
                typeof color === "number" ? "forestgreen" : color ?? "forestgreen"
              }
            />
          ),
        }}
      />
    </Tabs>
  );
}