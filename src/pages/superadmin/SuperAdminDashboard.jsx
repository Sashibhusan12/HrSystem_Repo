import React from "react";
import {
  Building2,
  Users,
  DollarSign,
  CreditCard,
  Activity,
  Server,
  ShieldCheck,
  UserPlus,
  TrendingUp,
  Crown,
  Database,
  ArrowUpRight
} from "lucide-react";


const StatCard = ({
  title,
  value,
  icon: Icon,
  color,
  growth
}) => (

  <div className="relative overflow-hidden bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-xl transition">


    <div className={`absolute right-0 top-0 w-32 h-32 rounded-full blur-3xl opacity-30 ${color}`}></div>


    <div className="flex justify-between items-start">


      <div className={`p-4 rounded-2xl ${color}`}>

        <Icon size={28} className="text-white" />

      </div>



      <div className="flex items-center gap-1 text-green-600 font-semibold text-sm">

        <TrendingUp size={15} />

        {growth}

      </div>


    </div>



    <p className="mt-6 text-sm text-slate-500 font-medium">

      {title}

    </p>


    <h2 className="text-4xl font-extrabold text-slate-900 mt-2">

      {value}

    </h2>



  </div>

)







const ActivityCard = () => (
  <div className="bg-white rounded-3xl border p-6 shadow-sm">


    <h2 className="text-xl font-bold mb-6">

      Latest Activity

    </h2>



    <div className="space-y-6">



      <div className="flex gap-4">

        <div className="p-3 rounded-full bg-indigo-100">

          <UserPlus className="text-indigo-600" />

        </div>


        <div>

          <p className="font-semibold">

            New tenant created

          </p>

          <span className="text-sm text-slate-500">

            2 minutes ago

          </span>

        </div>

      </div>





      <div className="flex gap-4">

        <div className="p-3 rounded-full bg-green-100">

          <ShieldCheck className="text-green-600" />

        </div>


        <div>

          <p className="font-semibold">

            Admin permission updated

          </p>

          <span className="text-sm text-slate-500">

            1 hour ago

          </span>

        </div>

      </div>





      <div className="flex gap-4">

        <div className="p-3 rounded-full bg-purple-100">

          <Server className="text-purple-600" />

        </div>


        <div>

          <p className="font-semibold">

            Server backup completed

          </p>

          <span className="text-sm text-slate-500">

            Yesterday

          </span>

        </div>

      </div>



    </div>

  </div>

)










export default function SuperAdminDashboard() {



  const cards = [

    {
      title: "Total Tenants",
      value: "1,248",
      growth: "+18%",
      icon: Building2,
      color: "bg-gradient-to-br from-indigo-500 to-blue-600"
    },


    {
      title: "Active Users",
      value: "24.5K",
      growth: "+12%",
      icon: Users,
      color: "bg-gradient-to-br from-green-500 to-emerald-600"
    },


    {
      title: "Monthly Revenue",
      value: "₹12.8L",
      growth: "+25%",
      icon: DollarSign,
      color: "bg-gradient-to-br from-yellow-500 to-orange-600"
    },


    {
      title: "Subscriptions",
      value: "986",
      growth: "+8%",
      icon: CreditCard,
      color: "bg-gradient-to-br from-purple-500 to-pink-600"
    }


  ];






  return (

    <div className="space-y-8">





      {/* HEADER */}

      <div className="flex justify-between items-center">


        <div>


          <h1 className="text-4xl font-black text-slate-900">

            Super Admin Dashboard 🚀

          </h1>


          <p className="text-slate-500 mt-2">

            Complete control center for your SaaS platform

          </p>


        </div>



        <button className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold flex gap-2 items-center">


          <Crown size={18} />

          Premium Admin


        </button>


      </div>









      {/* STAT CARDS */}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">


        {

          cards.map((x, i) => (

            <StatCard

              key={i}

              {...x}

            />

          ))

        }


      </div>









      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">





        {/* ANALYTICS */}

        <div className="xl:col-span-2 bg-white rounded-3xl border shadow-sm p-7">


          <div className="flex justify-between">


            <h2 className="text-xl font-bold">

              Revenue Analytics

            </h2>


            <Activity className="text-indigo-600" />


          </div>





          <div className="mt-8 h-72 rounded-2xl bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 flex items-center justify-center">


            <div className="text-center">


              <TrendingUp

                size={50}

                className="mx-auto text-indigo-500"

              />


              <p className="mt-3 text-slate-500">

                Interactive Chart Area

              </p>


            </div>


          </div>




        </div>







        <ActivityCard />




      </div>









      {/* BOTTOM CARDS */}


      <div className="grid md:grid-cols-3 gap-6">



        <div className="bg-gradient-to-br from-indigo-600 to-purple-700 rounded-3xl p-6 text-white">


          <Database />

          <h3 className="mt-5 text-xl font-bold">

            Database Status

          </h3>


          <p className="text-4xl font-black mt-3">

            99.99%

          </p>


          <p>

            Healthy performance

          </p>


        </div>






        <div className="bg-white rounded-3xl border p-6">


          <Building2 className="text-indigo-600" />


          <h3 className="font-bold mt-4">

            Top Plan

          </h3>


          <p className="text-3xl font-black mt-2">

            Enterprise

          </p>


          <span className="text-slate-500">

            420 Companies

          </span>


        </div>








        <div className="bg-white rounded-3xl border p-6">


          <ArrowUpRight className="text-green-600" />


          <h3 className="font-bold mt-4">

            Growth Rate

          </h3>


          <p className="text-3xl font-black mt-2">

            +32%

          </p>


          <span className="text-slate-500">

            Compared last month

          </span>


        </div>




      </div>






    </div>


  )

}