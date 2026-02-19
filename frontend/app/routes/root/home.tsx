import React from "react";
import type { Route } from "../../+types/root";
import { Button } from "@/components/ui/button";
import { Link } from "react-router";

export function meta(args: Route.MetaArgs) {
  return [
    { title: "FlowDesk" },
    { name: "description", content: "Welcome to FlowDesk!" },
  ];
}

export default function Homepage() {
  return (
    <div className="w-full h-screen flex items-center justify-center gap-4">
      <Button asChild className="bg-blue-500 text-white">
        <Link to="/sign-in">Login</Link>
      </Button>
      <Button asChild variant="outline" className="bg-blue-500 text-white">
        <Link to="/sign-up">Sign Up</Link>
      </Button>
    </div>
  );
}
