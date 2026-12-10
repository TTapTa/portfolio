package com.example.healthyfood.ui.information

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.fragment.app.Fragment
import com.example.healthyfood.R
import com.google.android.material.button.MaterialButton
import androidx.navigation.fragment.findNavController

class InformationFragment : Fragment() {
    override fun onCreateView(
        inflater: LayoutInflater, container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View? {
        val view = inflater.inflate(R.layout.fragment_information, container, false)

        val btnVkGroup = view.findViewById<MaterialButton>(R.id.btnVkGroup)
        btnVkGroup.setOnClickListener {
            val bundle = Bundle().apply {
                putString("url", "https://vk.com/club233841500")
            }
            findNavController().navigate(R.id.nav_webview, bundle)
        }

        return view
    }
}